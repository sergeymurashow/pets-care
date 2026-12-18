import { cookies } from "next/headers";
import { Pet } from "./art";
import { compareEvents, type getPets } from "./data";
import EventCard from "./event";
import {
  connectTimeline,
  eventId,
  eventParentId,
  groupTimeline,
  type TimelineEvent,
} from "./event-timeline";
import { dateLabel } from "./schedule";
import styles from "./event-timeline.module.css";

const eventStatus = {
  pending: null,
  done: "Выполнено",
  skipped: "Пропущено",
};

async function saveView(form: FormData) {
  "use server";

  const view = form.get("view");
  if (view !== "time" && view !== "pet") return;
  (await cookies()).set("event-view", view, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 31_536_000,
  });
}

function Timeline({
  events,
  from,
  heading: Heading,
}: {
  events: TimelineEvent[];
  from?: "home" | "upcoming";
  heading: "h2" | "h3" | "h4";
}) {
  const visible = new Set(events.map(eventId));
  return groupTimeline(events).map(([group, items]) => {
    const { rows, laneCount } = connectTimeline(items);
    const title =
      group === "untimed" ? "В течение дня"
        : group === "inactive" ? "Без ближайшей даты"
          : group === items[0].day ? "Сегодня" : dateLabel(group);
    return (
      <div key={group} className={styles.group}>
        <Heading className={styles.groupTitle}>{title}</Heading>
        <ul className={styles.events}>
          {items.map((item, index) => {
            const parent = eventParentId(item);
            return (
              <EventCard
                key={eventId(item)}
                item={item}
                from={from}
                parent={parent && visible.has(parent) ? parent : undefined}
              >
                {rows[index].length > 0 && (
                  <span className={styles.rail} aria-hidden="true">
                    {rows[index].map(({ lane, before, after, node }) => (
                      <span
                        key={lane}
                        className={styles.segment}
                        style={{ left: `${((lane + 1) / (laneCount + 1)) * 100}%` }}
                        data-before={before || undefined}
                        data-after={after || undefined}
                        data-node={node || undefined}
                      />
                    ))}
                  </span>
                )}
              </EventCard>
            );
          })}
        </ul>
      </div>
    );
  });
}

export default async function EventList({
  pets,
  from,
  petId,
  status = "all",
  filters,
}: {
  from?: "home" | "upcoming";
  pets: Awaited<ReturnType<typeof getPets>>;
  petId?: string;
  status?: "all" | keyof typeof eventStatus;
  filters?: React.ReactNode;
}) {
  const view = from && (await cookies()).get("event-view")?.value === "pet" ? "pet" : "time";
  const matchingPets = pets.filter((pet) => !petId || pet.id === petId);
  const eventPets = matchingPets.map((pet) => ({
    ...pet,
    events: pet.plans
      .filter((item) => (!from || item.next) && (status === "all" || item.status === eventStatus[status]))
      .map((item) => ({ ...item, speciesId: pet.speciesId, name: pet.name })),
  }));
  const events = eventPets.flatMap((pet) => pet.events).sort(compareEvents);
  const GroupHeading = from === "upcoming" ? "h2" : "h3";
  return (
    <div className={styles.timeline}>
      {from && (
        <div className={styles.toolbar}>
          <form action={saveView} className={styles.view} aria-label="Вид событий">
            <button name="view" value="time" aria-pressed={view === "time"}>По времени</button>
            <button name="view" value="pet" aria-pressed={view === "pet"}>По питомцам</button>
          </form>
          {filters}
        </div>
      )}
      {!events.length ? (
        <p className={styles.empty}>
          {petId || status !== "all"
            ? "Нет событий по выбранным фильтрам"
            : "Нет запланированных событий"}
        </p>
      ) : view === "pet" ? (
        eventPets.filter((pet) => pet.events.length > 0).map((pet) => (
          <section key={pet.id} className={styles.petGroup}>
            <GroupHeading className={styles.petTitle}>
              <Pet speciesId={pet.speciesId} name={pet.name} />
              {pet.name}
            </GroupHeading>
            <Timeline
              events={pet.events}
              from={from}
              heading={from === "upcoming" ? "h3" : "h4"}
            />
          </section>
        ))
      ) : (
        <Timeline events={events} from={from} heading={GroupHeading} />
      )}
    </div>
  );
}
