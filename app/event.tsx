import { frequency, dateLabel } from "./schedule";
import Link from "next/link";
import { Pet } from "@/app/art";
import { markEvent } from "./actions";
import type { Plan } from "./data";
export default function EventCard({
  item,
  from,
}: {
  from?: "home" | "upcoming";
  item: Plan & { speciesId: string; name: string };
}) {
  const action = markEvent.bind(null, item.planId, item.sourceDay, item.slot);
  const sourceTime = item.parentId ? item.triggerTime : item.completedTime;
  return (
    <article>
      <div className="row">
        <Link href={`/pets/${item.petId}${from ? `?from=${from}` : ""}`}>
          <Pet speciesId={item.speciesId} />
          {item.name}
        </Link>
        <strong>
          {item.next
            ? (item.next === item.day ? "Сегодня" : dateLabel(item.next)) +
              " · " +
              (item.time || "В течение дня")
            : item.parentId
              ? "Ожидает первого шага"
              : "Завершено"}
        </strong>
      </div>
      <h3>{item.task}</h3>
      {item.parentId && (
        <p className="dependency">
          Через {item.delayMinutes} мин после «{item.parentTask}»
        </p>
      )}
      <p>
        {[item.type, frequency(item), item.dose, item.condition]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <Link
        className="link"
        href={`/pets/${item.petId}/treatments/${item.planId}`}
      >
        План лечения →
      </Link>
      {sourceTime && (
        <details className="completion" key={sourceTime}>
          <summary>
            {item.parentId ? "Первый шаг" : "Выполнено"} ·{" "}
            {item.sourceDay !== item.day && dateLabel(item.sourceDay) + " · "}
            {sourceTime} — изменить время
          </summary>
          <form className="actions" action={action}>
            <label>
              Время выполнения{item.parentId && " первого шага"}
              <input
                aria-label="Время выполнения"
                type="time"
                name="completedTime"
                required
                defaultValue={sourceTime}
              />
            </label>
            <button name="status" value="correct">
              Сохранить время
            </button>
          </form>
        </details>
      )}
      {(item.next === item.day || item.triggerTime) && (
        <form className="actions" action={action}>
          {item.status ? (
            <>
              <strong>{item.status}</strong>
              {item.hasOutcome ? (
                <small>Сначала отмените отметку зависимого действия</small>
              ) : (
                <button name="status" value="undo">
                  Отменить
                </button>
              )}
            </>
          ) : (
            <>
              <button name="status" value="skipped">
                Пропустить
              </button>
              <button name="status" value="done">
                Готово
              </button>
            </>
          )}
        </form>
      )}
    </article>
  );
}
