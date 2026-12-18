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
      <div className="page-heading">
        <h1>Питомцы</h1>
        <div className="page-actions">
          <Link className="link" href="/archive">Архив</Link>
          <Link className="primary" href="/pets/new">Добавить питомца</Link>
        </div>
      </div>
      {pets.length ? (
        <ul className="pet-list">
          {pets.map((p) => {
            const next = p.plans.find((plan) => plan.next && !plan.status);
            return (
              <li key={p.id}>
                <Link className="pet-list-link" href={`/pets/${p.id}`}>
                  <Pet speciesId={p.speciesId} name={p.name} />
                  <span className="pet-list-name">
                    <strong>{p.name}</strong>
                    <span>{[p.speciesName, p.age].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="pet-list-next">
                    {next
                      ? [
                          next.next && next.next !== next.day ? dateLabel(next.next) : "",
                          next.time || "В течение дня",
                        ].filter(Boolean).join(" ") + " · " + next.task
                      : "Нет ближайших дел"}
                  </span>
                  <span className="pet-list-arrow" aria-hidden="true">→</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>Питомцев пока нет.</p>
      )}
    </>
  );
}
