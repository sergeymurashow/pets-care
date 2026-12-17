import { setJournalArchived } from "./archive-actions";
import { saveNotes, addEntry } from "./actions";
import { journal } from "./data";

export function PetNotes({
  id,
  notes,
}: {
  id: string;
  notes: string;
}) {
  return (
    <form action={saveNotes.bind(null, id)}>
      <label>
        Заметки
        <textarea
          key={notes}
          name="notes"
          defaultValue={notes}
          maxLength={5000}
        />
      </label>
      <button className="primary">Сохранить заметки</button>
    </form>
  );
}

export async function HealthJournal({ id, name }: { id: string; name: string }) {
  const entries = await journal(id);
  return (
    <details className="add">
      <summary className="primary">Дневник здоровья</summary>
      <form action={addEntry.bind(null, id)}>
        <label>
          Самочувствие · {name}
          <textarea required name="entry" maxLength={5000} />
        </label>
        <button className="primary">Добавить запись</button>
      </form>
      {entries.map((row) => (
        <article key={row.id}>
          <time>
            {new Date(row.created_at.replace(" ", "T") + "Z").toLocaleString(
              "ru-RU",
              {
                timeZone: "Asia/Tbilisi",
                dateStyle: "short",
                timeStyle: "short",
              },
            )}
          </time>
          <div className="entry">{row.entry}</div>
          <form
            className="actions"
            action={setJournalArchived.bind(null, id, row.id, true)}
          >
            <button>Архивировать запись</button>
          </form>
        </article>
      ))}
      {!entries.length && <p>Записей пока нет</p>}
    </details>
  );
}
