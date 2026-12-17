import { archivePet } from "@/app/archive-actions";
import Link from "next/link";
import { Pet } from "@/app/art";
import { getPet } from "@/app/data";
import EventCard from "@/app/event";
import { HealthJournal, PetNotes } from "@/app/notes";
export default async function Profile({
  params,
  searchParams,
}: PageProps<"/pets/[petId]">) {
  const { petId } = await params;
  const { from } = await searchParams;
  const back =
    from === "home"
      ? { href: "/", label: "Главная" }
      : from === "upcoming"
        ? { href: "/upcoming", label: "Ближайшие события" }
        : { href: "/pets", label: "Питомцы" };
  const pet = await getPet(petId);
  return (
    <>
      <Link className="back" href={back.href}>
        ← {back.label}
      </Link>
      <section className="animal">
        <Pet speciesId={pet.speciesId} />
        <div>
          <h1>{pet.name}</h1>
          {pet.speciesName} · {pet.birth} · {pet.age}
          {pet.weight && " · " + pet.weight}
          <br />
          <Link className="link" href={`/pets/${pet.id}/edit`}>
            Редактировать
          </Link>
        </div>
      </section>
      <article>
        <b>Питание</b>
        <p>{pet.food || "—"}</p>
        <b>Прогулки</b>
        <p>{pet.walks || "—"}</p>
      </article>
      <HealthJournal id={pet.id} name={pet.name} />
      <h2>Лечение и уход</h2>
      <Link className="primary add" href={`/pets/${pet.id}/treatments/new`}>
        + Добавить план или действие
      </Link>
      {pet.plans.map((plan) => (
        <EventCard
          key={plan.planId + ":" + plan.sourceDay + plan.slot}
          item={{ ...plan, speciesId: pet.speciesId, name: pet.name }}
        />
      ))}
      <PetNotes notes={pet.notes} id={pet.id} />
      <form className="actions" action={archivePet.bind(null, pet.id)}>
        <button>Архивировать питомца</button>
      </form>
    </>
  );
}
