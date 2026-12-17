import { dateLabel } from "../schedule";
import Link from "next/link";
import { Pet } from "@/app/art";
import { connection } from "next/server";
import { getPets } from "@/app/data";

export default async function Pets() {
  await connection();
  const pets = await getPets();
  return (
    <>
      <Link className="back" href="/">
        ← Главная
      </Link>
      <h1>Питомцы</h1>
      <Link className="link" href="/archive">
        Архив
      </Link>
      <Link className="primary add" href="/pets/new">
        + Добавить питомца
      </Link>
      {pets.map((p) => {
        const next = p.plans.find((plan) => plan.next && !plan.status);
        return (
          <Link className="animal" key={p.id} href={`/pets/${p.id}`}>
            <Pet speciesId={p.speciesId} />
            <div>
              <h3>
                {p.name} · {p.speciesName} · {p.age}
              </h3>
              {next
                ? (next.next && next.next !== next.day
                    ? dateLabel(next.next) + " "
                    : "") +
                  (next.time || "В течение дня") +
                  " · " +
                  next.task
                : "Нет ближайших дел"}
            </div>
            →
          </Link>
        );
      })}
    </>
  );
}
