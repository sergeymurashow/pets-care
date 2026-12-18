import "server-only";
import { notFound } from "next/navigation";
import { requireOwner } from "./auth";
import { nextDate } from "./schedule";
import { db } from "./db";
import type { PlanDefinition } from "./plan-data";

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
type OccurrenceOutcome = {
  status: string | null;
  completedTime: string | null;
  hasOutcome: number;
};
type PlanOccurrence = OccurrenceOutcome & {
  parentTask: string | null;
  slot: string;
  time: string;
  day: string;
  next: string | null;
  sourceDay: string;
  triggerTime: string | null;
};
export type Plan = PlanDefinition & PlanOccurrence;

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

type Reader = Pick<Awaited<ReturnType<typeof db>>, "all">;

export async function getPlans(
  database: Reader,
  owner: string,
  day: string,
  petId: string | null = null,
): Promise<Plan[]> {
  const rows = await database.all<
    Omit<PlanDefinition, "times" | "slotIds"> &
    Pick<PlanOccurrence, "parentTask" | "slot" | "time" | "triggerTime"> & {
      slots: string;
      due: string | null;
      triggerDay: string | null;
      outcomes: string;
    }
  >(`
    SELECT p.id AS planId,p.pet_id AS petId,p.slots, coalesce(trigger_event.slot, json_extract(s.value,'$.id')) AS slot, json_extract(s.value,'$.time') AS time,p.task,p.condition,p.dose,
      p.type,p.start,p.unit,p.interval,p.end,p.notes,p.parent_id AS parentId,
      parent.task AS parentTask,p.delay_minutes AS delayMinutes,
      (SELECT json_group_object(e.day,json_object(
        'status',CASE e.status WHEN 'done' THEN 'Выполнено' WHEN 'skipped' THEN 'Пропущено' END,
        'completedTime',strftime('%H:%M',e.completed_at,'+4 hours'),
        'hasOutcome',EXISTS(SELECT 1 FROM plans child JOIN events outcome ON child.id=outcome.plan_id
          WHERE child.parent_id=p.id AND child.pet_id=p.pet_id AND outcome.day=e.day AND outcome.slot=e.slot)
      )) FROM events e
      WHERE e.plan_id=p.id AND e.slot=coalesce(trigger_event.slot,json_extract(s.value,'$.id'))
        AND e.day>=coalesce(trigger_event.day,?)
        AND (p.parent_id IS NULL OR e.day=trigger_event.day)
      ) AS outcomes,
      strftime('%H:%M',trigger_event.completed_at,'+4 hours') AS triggerTime,
      trigger_event.day AS triggerDay,
      datetime(trigger_event.completed_at,'+4 hours','+'||p.delay_minutes||' minutes') AS due
    FROM plans p JOIN pets ON pets.id=p.pet_id AND pets.archived=0
    JOIN json_each(p.slots) s
    LEFT JOIN plans parent ON parent.id=p.parent_id AND parent.pet_id=p.pet_id
    LEFT JOIN events trigger_event ON trigger_event.plan_id=parent.id
      AND trigger_event.status='done' AND trigger_event.completed_at IS NOT NULL
      AND trigger_event.day BETWEEN date(?,'-1 day') AND ?
      AND date(trigger_event.completed_at,'+4 hours','+'||p.delay_minutes||' minutes')>=?
    WHERE pets.owner_email=? AND (? IS NULL OR pets.id=?)
      AND p.archived=0 AND (p.parent_id IS NULL OR parent.archived=0)
  `, day, day, day, day, owner, petId, petId);
  return rows
    .map(({ due, slots, triggerDay, outcomes, ...row }) => {
      const entries = JSON.parse(slots) as { id: string; time: string }[];
      const next = row.parentId ? (due?.slice(0, 10) ?? null) : nextDate(row, day);
      // A follow-up keeps its trigger's occurrence key even when due after midnight.
      const occurrenceDay = row.parentId ? triggerDay : next;
      const outcome = occurrenceDay
        ? (JSON.parse(outcomes) as Partial<Record<string, OccurrenceOutcome>>)[occurrenceDay]
        : undefined;
      return {
        times: entries.map((s) => s.time),
        slotIds: entries.map((s) => s.id),
        ...row,
        day,
        next,
        sourceDay: occurrenceDay ?? day,
        time: due?.slice(11, 16) ?? row.time,
        status: outcome?.status ?? null,
        completedTime: outcome?.completedTime ?? null,
        hasOutcome: outcome?.hasOutcome ?? 0,
      };
    })
    .sort(compareEvents);
}

async function selectPets(database: Reader, owner: string, id: string | null) {
  const day = today();
  const pets = await database.all<PetRow>(
    `SELECT pets.id,pets.name,pets.birth,pets.weight,pets.food,pets.walks,pets.notes,
          species.id AS speciesId,species.name AS speciesName
        FROM pets JOIN species ON species.id=pets.species_id AND species.owner_email IN ('',pets.owner_email)
        WHERE pets.archived=0 AND pets.owner_email=? AND (? IS NULL OR pets.id=?) ORDER BY pets.id`,
    owner, id, id,
  );
  if (!pets.length) return [];
  const plans = await getPlans(database, owner, day, id);
  return pets.map((row) => ({
    ...profile(row, day),
    plans: plans.filter((p) => p.petId === row.id),
  }));
}

export async function getPets() {
  const owner = await requireOwner();
  return selectPets(await db(), owner, null);
}

export async function getSpecies() {
  const owner = await requireOwner();
  const database = await db();
  const rows = await database.all<Species>(
    "SELECT id,name FROM species WHERE owner_email IN ('',?)", owner,
  );
  return rows
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));
}

async function selectPet(database: Reader, owner: string, id: string) {
  if (typeof id !== "string" || !id) notFound();
  const [pet] = await selectPets(database, owner, id);
  return pet ?? notFound();
}

export async function getPet(id: string) {
  const owner = await requireOwner();
  return selectPet(await db(), owner, id);
}

export async function journal(id: string) {
  const owner = await requireOwner();
  const database = await db();
  return database.all<{ id: number; entry: string; created_at: string }>(
    `SELECT journal.id,journal.entry,journal.created_at
    FROM journal JOIN pets ON pets.id=journal.pet_id
    WHERE journal.archived=0 AND pets.archived=0 AND pets.id=? AND pets.owner_email=?
    ORDER BY journal.id DESC`,
    id, owner,
  );
}
