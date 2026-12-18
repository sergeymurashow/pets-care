import Link from "next/link";
import { Pet } from "./art";
import { markEvent } from "./actions";
import { eventId, type TimelineEvent } from "./event-timeline";
import { frequency, dateLabel } from "./schedule";
import styles from "./event-timeline.module.css";

export default function EventCard({
  item,
  from,
  parent,
  children,
}: {
  from?: "home" | "upcoming";
  item: TimelineEvent;
  parent?: string;
  children: React.ReactNode;
}) {
  const action = markEvent.bind(null, item.planId, item.sourceDay, item.slot);
  const sourceTime = item.parentId ? item.triggerTime : item.completedTime;
  const canMark = item.next === item.day || Boolean(item.triggerTime);
  const canComplete = canMark && !item.status;
  const status = item.status ??
    (item.next ? "Ожидает" : item.parentId ? "Ожидает первого шага" : "Завершено");
  const id = eventId(item);
  const day = item.next && (item.next === item.day ? "Сегодня" : dateLabel(item.next));

  return (
    <li className={styles.row} data-can-complete={canComplete || undefined}>
      {children}
      <details className={styles.disclosure}>
        <summary id={id} className={styles.summary}>
          <span className={styles.when}>
            {item.next && (item.time ? (
              <time dateTime={item.next + "T" + item.time} aria-label={day + " " + item.time}>
                {item.time}
              </time>
            ) : (
              <>
                <span className={styles.visuallyHidden}>
                  {item.next === item.day ? "Сегодня, в течение дня" : "В течение дня"}
                </span>
                {item.next === item.day
                  ? <span aria-hidden="true">—</span>
                  : <time dateTime={item.next}>{day}</time>}
              </>
            ))}
          </span>
          <span className={styles.task}>
            <strong id={id + "-task"}>{item.task}</strong>
            {item.parentTask && (
              <span className={styles.after}>После «{item.parentTask}»</span>
            )}
          </span>
          <span className={styles.pet}>
            <Pet speciesId={item.speciesId} name={item.name} />
            <span>{item.name}</span>
          </span>
          <span
            className={styles.status}
            data-outcome={item.status === "Выполнено" ? "done" : item.status ? "skipped" : undefined}
          >
            {status}
          </span>
          <span className={styles.chevron} aria-hidden="true" />
        </summary>
        <div className={styles.expanded}>
          {item.parentId && (
            <p className={styles.dependency}>
              Через {item.delayMinutes} мин после{" "}
              {parent ? <a href={"#" + encodeURIComponent(parent)}>«{item.parentTask}»</a>
                : <>«{item.parentTask}»</>}
            </p>
          )}
          <p>{[item.type, frequency(item), item.dose, item.condition].filter(Boolean).join(" · ")}</p>
          {item.notes && <p className={styles.notes}>{item.notes}</p>}
          {item.parentId && item.completedTime && <p>Выполнено в {item.completedTime}</p>}
          <div className={styles.links}>
            <Link href={`/pets/${item.petId}/treatments/${item.planId}`}>
              План лечения →
            </Link>
            {from && <Link href={`/pets/${item.petId}?from=${from}`}>Профиль · {item.name} →</Link>}
          </div>
          {sourceTime && (
            <details className={styles.completion} key={sourceTime}>
              <summary>
                {item.parentId ? "Первый шаг" : "Выполнено"} ·{" "}
                {item.sourceDay !== item.day && dateLabel(item.sourceDay) + " · "}
                {sourceTime} — изменить время
              </summary>
              <form className={styles.actions} action={action}>
                <label>
                  Время выполнения{item.parentId && " первого шага"}
                  <input type="time" name="completedTime" required defaultValue={sourceTime} />
                </label>
                <button name="status" value="correct">Сохранить время</button>
              </form>
            </details>
          )}
          {canMark && (
            item.hasOutcome ? (
              <p className={styles.undoHint}>Сначала отмените отметку зависимого действия</p>
            ) : (
              <form className={styles.actions} action={action}>
                {item.status ? (
                  <button name="status" value="undo">Отменить</button>
                ) : (
                  <button name="status" value="skipped">Пропустить</button>
                )}
              </form>
            )
          )}
        </div>
      </details>
      {canComplete && (
        <form className={styles.doneForm} action={action}>
          <button name="status" value="done" aria-describedby={id + "-task"}>Готово</button>
        </form>
      )}
    </li>
  );
}
