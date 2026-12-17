"use server";
import { revalidatePath } from "next/cache";
import { db } from "./db";
import { getPet, getPlans, today } from "./data";

function text(form: FormData, key: string) {
  const value = form.get(key);
  if (typeof value !== "string" || value.length > 5000)
    throw Error("Некорректный текст");
  return value.trim();
}

export async function saveNotes(id: string, form: FormData) {
  const pet = getPet(id);
  db()
    .prepare("UPDATE pets SET notes=? WHERE id=?")
    .run(text(form, "notes"), pet.id);
  revalidatePath("/pets/" + pet.id);
}

export async function addEntry(id: string, form: FormData) {
  const pet = getPet(id);
  const entry = text(form, "entry");
  if (!entry) return;
  db()
    .prepare("INSERT INTO journal(pet_id,entry) VALUES(?,?)")
    .run(pet.id, entry);
  revalidatePath("/pets/" + pet.id);
}

export async function markEvent(
  planId: string,
  day: string,
  slot: string,
  form: FormData,
) {
  const status = form.get("status");
  const database = db();
  const current = today();
  const plan = getPlans(current).find(
    (p) =>
      p.planId === planId &&
      p.slot === slot &&
      p.sourceDay === day &&
      (p.next === current || (p.parentId && p.triggerTime)),
  );
  if (plan && status === "correct") {
    const time = text(form, "completedTime");
    const source = plan.parentId ?? planId;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
    database
      .prepare(
        `UPDATE events SET completed_at=datetime(?, '-4 hours')
      WHERE plan_id=? AND day=? AND slot=? AND status='done'`,
      )
      .run(day + " " + time + ":00", source, day, slot);
  } else if (plan && status === "undo") {
    // A completed follow-up must be undone explicitly before its trigger.
    database
      .prepare(
        `DELETE FROM events WHERE plan_id=? AND day=? AND slot=? AND NOT EXISTS (
      SELECT 1 FROM plans child JOIN events outcome ON child.id=outcome.plan_id
      WHERE child.parent_id=? AND outcome.day=? AND outcome.slot=?
    )`,
      )
      .run(planId, day, slot, planId, day, slot);
  } else if (plan && (status === "done" || status === "skipped")) {
    database
      .prepare(
        `INSERT INTO events(plan_id,day,slot,status,completed_at)
      VALUES(?,?,?,?,CASE WHEN ?='done' THEN CURRENT_TIMESTAMP END)
      ON CONFLICT(plan_id,day,slot) DO NOTHING`,
      )
      .run(planId, day, slot, status, status);
  }
  revalidatePath("/");
  if (plan) revalidatePath("/pets/" + plan.petId);
  revalidatePath("/pets");
  revalidatePath("/upcoming");
}
