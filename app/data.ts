import { notFound } from "next/navigation";
import { nextDate, type Schedule } from "./schedule";
import { db } from "./db";

export function today() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tbilisi" }).format(
    new Date(),
  );
}

export type Species = { id: string; name: string };

type PetRow = {
  id: string;
  name: string;
  speciesId: string;
  speciesName: string;
  birth: string;
  weight: string;
  food: string;
  walks: string;
  notes: string;
};
export type Plan = Schedule & {
  notes: string;
  next: string | null;
  parentId: string | null;
  parentTask: string | null;
  delayMinutes: number;
  sourceDay: string;
  completedTime: string | null;
  triggerTime: string | null;
  hasOutcome: number;
  planId: string;
  petId: string;
  slot: string;
  times: string[];
  slotIds: string[];
  time: string;
  task: string;
  condition: string;
  dose: string;
  type: string;
  status: string | null;
  day: string;
};

function profile(row: PetRow, day: string) {
  const years =
    Number(day.slice(0, 4)) -
    Number(row.birth.slice(0, 4)) -
    Number(day.slice(5) < row.birth.slice(5));
  const unit = new Intl.PluralRules("ru").select(years);
  return {
    ...row,
    birthISO: row.birth,
    birth: row.birth.split("-").reverse().join("."),
    age:
      years + " " + (unit === "one" ? "год" : unit === "few" ? "года" : "лет"),
  };
}

export function compareEvents(a: Plan, b: Plan) {
  return (
    (a.next ?? "z").localeCompare(b.next ?? "z") ||
    (a.time || "24:00").localeCompare(b.time || "24:00")
  );
}

export function getPlans(day = today()): Plan[] {
  // Keep the original occurrence as the key even if the follow-up is after midnight.
  const rows = db()
    .prepare(
      `
    SELECT p.id AS planId,p.pet_id AS petId,p.slots, coalesce(trigger_event.slot, json_extract(s.value,'$.id')) AS slot, json_extract(s.value,'$.time') AS time,p.task,p.condition,p.dose,
      p.type,p.start,p.unit,p.interval,p.end,p.notes,p.parent_id AS parentId,
      parent.task AS parentTask,p.delay_minutes AS delayMinutes,
      EXISTS(SELECT 1 FROM plans child JOIN events outcome ON child.id=outcome.plan_id
        WHERE child.parent_id=p.id AND outcome.day=e.day AND outcome.slot=e.slot) AS hasOutcome,
      strftime('%H:%M',e.completed_at,'+4 hours') AS completedTime,
      strftime('%H:%M',trigger_event.completed_at,'+4 hours') AS triggerTime,
      coalesce(trigger_event.day,?) AS sourceDay,
      datetime(trigger_event.completed_at,'+4 hours','+'||p.delay_minutes||' minutes') AS due,
      CASE e.status WHEN 'done' THEN 'Выполнено' WHEN 'skipped' THEN 'Пропущено' END AS status
    FROM plans p JOIN pets ON pets.id=p.pet_id AND pets.archived=0
    JOIN json_each(p.slots) s
    LEFT JOIN plans parent ON parent.id=p.parent_id AND parent.pet_id=p.pet_id
    LEFT JOIN events trigger_event ON trigger_event.plan_id=parent.id
      AND trigger_event.status='done' AND trigger_event.completed_at IS NOT NULL
      AND trigger_event.day BETWEEN date(?,'-1 day') AND ?
      AND date(trigger_event.completed_at,'+4 hours','+'||p.delay_minutes||' minutes')>=?
    LEFT JOIN events e ON e.plan_id=p.id AND e.day=coalesce(trigger_event.day,?) AND e.slot=coalesce(trigger_event.slot,json_extract(s.value,'$.id'))
    WHERE p.archived=0 AND (p.parent_id IS NULL OR parent.archived=0)
  `,
    )
    .all(day, day, day, day, day) as (Omit<
    Plan,
    "next" | "day" | "times" | "slotIds"
  > & { slots: string; due: string | null })[];
  return rows
    .map(({ due, slots, ...row }) => {
      const entries = JSON.parse(slots) as { id: string; time: string }[];
      return {
        times: entries.map((s) => s.time),
        slotIds: entries.map((s) => s.id),
        ...row,
        day,
        next: row.parentId ? (due?.slice(0, 10) ?? null) : nextDate(row, day),
        time: due?.slice(11, 16) ?? row.time,
      };
    })
    .sort(compareEvents);
}

export function getPets() {
  const day = today();
  const plans = getPlans(day);
  return (
    db()
      .prepare(
        `SELECT pets.id,pets.name,pets.birth,pets.weight,pets.food,pets.walks,pets.notes,
          species.id AS speciesId,species.name AS speciesName
        FROM pets JOIN species ON species.id=pets.species_id
        WHERE pets.archived=0 ORDER BY pets.id`,
      )
      .all() as PetRow[]
  ).map((row) => ({
    ...profile(row, day),
    plans: plans.filter((p) => p.petId === row.id),
  }));
}

export function getSpecies() {
  const rows = db().prepare("SELECT id,name FROM species").all() as Species[];
  return rows
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));
}

export function parentOptions(plans: Plan[], except?: string) {
  return plans
    .filter(
      (p) => !p.parentId && p.planId !== except && p.slot === p.slotIds[0],
    )
    .map(({ planId, task }) => ({ planId, task }));
}

export function getPet(id: string) {
  return getPets().find((p) => p.id === id) ?? notFound();
}

export function journal(id: string) {
  return db()
    .prepare(
      "SELECT id,entry,created_at FROM journal WHERE archived=0 AND pet_id=? ORDER BY id DESC",
    )
    .all(id) as { id: number; entry: string; created_at: string }[];
}
