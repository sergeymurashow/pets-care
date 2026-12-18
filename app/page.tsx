import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Pet } from "./art";
import { getPets } from "./data";
import EventList from "./event-list";
import styles from "./event-timeline.module.css";

const statusOptions = [
  ["all", "Все статусы"],
  ["pending", "Ожидают выполнения"],
  ["done", "Выполнено"],
  ["skipped", "Пропущено"],
] as const;

function eventStatus(value: unknown) {
  return statusOptions.find(([status]) => status === value)?.[0] ?? "all";
}

async function saveEventFilters(form: FormData) {
  "use server";

  const pet = (await getPets()).find(({ id }) => id === form.get("pet"));
  const filters = await cookies();
  const options = { httpOnly: true, sameSite: "lax", maxAge: 31_536_000 } as const;
  filters.set("event-pet", pet?.id ?? "", options);
  filters.set("event-status", eventStatus(form.get("status")), options);
  redirect("/");
}

export default async function Home() {
  const filters = await cookies();
  const pets = await getPets();
  const selectedPet = pets.find(({ id }) => id === filters.get("event-pet")?.value);
  const status = eventStatus(filters.get("event-status")?.value);
  return (
    <>
      <div className="section-title">
        <h1>Питомцы</h1>
        <Link className="link" href="/pets">
          Все питомцы →
        </Link>
      </div>
      <div className="pet-strip">
        {pets.map((pet) => (
          <Link href={`/pets/${pet.id}?from=home`} key={pet.id}>
            <Pet speciesId={pet.speciesId} name={pet.name} />
            {pet.name}
          </Link>
        ))}
        <Link href="/pets/new">
          <span aria-hidden="true">＋</span>Добавить
        </Link>
      </div>
      <h2>Ближайшие события</h2>
      <EventList
        pets={pets}
        from="home"
        petId={selectedPet?.id}
        status={status}
        filters={
          <form action={saveEventFilters} className={styles.filters} aria-label="Фильтры событий">
            <label>
              Питомец
              <select name="pet" defaultValue={selectedPet?.id ?? ""}>
                <option value="">Все питомцы</option>
                {pets.map(({ id, name }) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              Статус
              <select name="status" defaultValue={status}>
                {statusOptions.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <button type="submit">Применить фильтры</button>
          </form>
        }
      />
    </>
  );
}
