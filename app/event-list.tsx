import { compareEvents, type getPets } from "./data";
import EventCard from "./event";

const eventStatus = {
  pending: null,
  done: "Выполнено",
  skipped: "Пропущено",
};

export default function EventList({
  pets,
  from,
  petId,
  status = "all",
}: {
  from: "home" | "upcoming";
  pets: Awaited<ReturnType<typeof getPets>>;
  petId?: string;
  status?: "all" | keyof typeof eventStatus;
}) {
  const events = pets
    .filter((pet) => !petId || pet.id === petId)
    .flatMap((p) =>
      p.plans
        .filter(
          (plan) =>
            plan.next && (status === "all" || plan.status === eventStatus[status]),
        )
        .map((plan) => ({ ...plan, speciesId: p.speciesId, name: p.name })),
    )
    .sort(compareEvents);
  if (!events.length)
    return (
      <p>
        {petId || status !== "all"
          ? "Нет событий по выбранным фильтрам"
          : "Нет запланированных событий"}
      </p>
    );
  return events.map((item) => (
    <EventCard
      key={item.planId + item.sourceDay + item.slot}
      item={item}
      from={from}
    />
  ));
}
