import Link from "next/link";
import { requireOwner } from "@/app/auth";
import { db } from "@/app/db";
import {
  deleteArchivedEntry,
  deleteArchivedPet,
  deleteArchivedPlan,
  restorePet,
  restorePlan,
  setJournalArchived,
} from "@/app/archive-actions";

type Pet = { id: string; name: string; archived: number };
type ArchivedPlan = { id: string; pet_id: string; name: string; task: string };
type ArchivedEntry = {
  id: number;
  pet_id: string;
  name: string;
  entry: string;
  created_at: string;
};

const kinds = [
  { value: "", label: "Все типы" },
  { value: "pets", label: "Питомцы" },
  { value: "plans", label: "Планы и действия" },
  { value: "journal", label: "Дневник здоровья" },
];

function DeleteConfirmation({
  action,
  warning,
}: {
  action: (form: FormData) => Promise<void>;
  warning: string;
}) {
  return (
    <details className="delete-confirmation">
      <summary>Удалить навсегда</summary>
      <form action={action}>
        <p>{warning}</p>
        <p>
          <label>
            <input type="checkbox" name="confirmed" value="yes" required />{" "}
            Подтверждаю удаление
          </label>
        </p>
        <button className="danger" type="submit">Удалить навсегда</button>
      </form>
    </details>
  );
}

export default async function ArchivePage({ searchParams }: PageProps<"/archive">) {
  const owner = await requireOwner();
  const query = await searchParams;
  const database = await db();
  const petOptions = await database.all<Pet>(
    "SELECT id, name, archived FROM pets WHERE owner_email=? ORDER BY name, id",
    owner,
  );
  const kind = kinds.find(({ value }) => value === query.kind)?.value ?? "";
  const petId = petOptions.find(({ id }) => id === query.pet)?.id ?? null;
  const pets =
    !kind || kind === "pets"
      ? petOptions.filter((pet) => pet.archived === 1 && (!petId || pet.id === petId))
      : [];
  const plans =
    !kind || kind === "plans"
      ? await database.all<ArchivedPlan>(`
        SELECT plan.id, plan.pet_id, plan.task, pet.name
        FROM plans plan JOIN pets pet ON pet.id = plan.pet_id
        WHERE pet.owner_email=? AND plan.archived = 1 AND (? IS NULL OR pet.id = ?)
        ORDER BY pet.name, plan.task, plan.id
      `, owner, petId, petId)
      : [];
  const entries =
    !kind || kind === "journal"
      ? await database.all<ArchivedEntry>(`
        SELECT entry.id, entry.pet_id, entry.entry, entry.created_at, pet.name
        FROM journal entry JOIN pets pet ON pet.id = entry.pet_id
        WHERE pet.owner_email=? AND entry.archived = 1 AND (? IS NULL OR pet.id = ?)
        ORDER BY entry.id DESC
      `, owner, petId, petId)
      : [];

  return (
    <>
      <Link className="back" href="/pets">
        ← Питомцы
      </Link>
      <h1>Архив</h1>
      <form action="/archive" className="editor archive-filters">
        <label>
          Тип записи
          <select name="kind" key={kind} defaultValue={kind}>
            {kinds.map(({ value, label }) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Питомец
          <select name="pet" key={petId ?? ""} defaultValue={petId ?? ""}>
            <option value="">Все питомцы</option>
            {petOptions.map(({ id, name }) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div>
          <button type="submit">Применить</button>{" "}
          {(kind || petId) && (
            <Link className="link" href="/archive">
              Сбросить
            </Link>
          )}
        </div>
      </form>
      {!pets.length && !plans.length && !entries.length && (
        <p>
          {kind || petId
            ? "По выбранным фильтрам ничего нет."
            : "В архиве пока ничего нет."}
        </p>
      )}
      {pets.length > 0 && (
        <section className="archive-section">
          <h2>Питомцы</h2>
          {pets.map((pet) => (
            <article className="panel" key={pet.id}>
              <h3>{pet.name}</h3>
              <form className="actions" action={restorePet.bind(null, pet.id)}>
                <button>Восстановить питомца</button>
              </form>
              <DeleteConfirmation
                action={deleteArchivedPet.bind(null, pet.id)}
                warning="Карточка питомца, все его планы, история выполнения и записи дневника будут удалены навсегда, включая активные записи."
              />
            </article>
          ))}
        </section>
      )}
      {plans.length > 0 && (
        <section className="archive-section">
          <h2>Планы и действия</h2>
          {plans.map((plan) => (
            <article className="panel" key={plan.id}>
              <h3>{plan.task}</h3>
              <p>{plan.name}</p>
              <form
                className="actions"
                action={restorePlan.bind(null, plan.pet_id, plan.id)}
              >
                <button>Восстановить план</button>
              </form>
              <DeleteConfirmation
                action={deleteArchivedPlan.bind(null, plan.pet_id, plan.id)}
                warning="План, все его зависимые действия (включая активные) и их история выполнения будут удалены навсегда."
              />
            </article>
          ))}
        </section>
      )}
      {entries.length > 0 && (
        <section className="archive-section">
          <h2>Дневник здоровья</h2>
          {entries.map((row) => (
            <article className="panel" key={row.id}>
              <h3>{row.name}</h3>
              <time>
                {new Date(
                  row.created_at.replace(" ", "T") + "Z",
                ).toLocaleString("ru-RU", {
                  timeZone: "Asia/Tbilisi",
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </time>
              <div className="entry">{row.entry}</div>
              <form
                className="actions"
                action={setJournalArchived.bind(
                  null,
                  row.pet_id,
                  row.id,
                  false,
                )}
              >
                <button>Восстановить запись</button>
              </form>
              <DeleteConfirmation
                action={deleteArchivedEntry.bind(null, row.pet_id, row.id)}
                warning="Запись дневника будет удалена навсегда."
              />
            </article>
          ))}
        </section>
      )}
    </>
  );
}
