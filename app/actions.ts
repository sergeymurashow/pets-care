"use server";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { requireOwner } from "./auth";
import { db } from "./db";
import { getPlans, today } from "./data";

function text(form: FormData, key: string) {
  const value = form.get(key);
  if (typeof value !== "string" || value.length > 5000)
    throw Error("Некорректный текст");
  return value.trim();
}

export async function saveNotes(id: string, form: FormData) {
  const owner = await requireOwner();
  const database = await db();
  const result = await database.run(
    "UPDATE pets SET notes=? WHERE id=? AND owner_email=? AND archived=0",
    text(form, "notes"), id, owner,
  );
  if (!result.changes) notFound();
  revalidatePath("/pets/" + id);
}

export async function addEntry(id: string, form: FormData) {
  const owner = await requireOwner();
  const entry = text(form, "entry");
  if (!entry) return;
  const database = await db();
  const result = await database.run(
    `INSERT INTO journal(pet_id,entry)
    SELECT id,? FROM pets WHERE id=? AND owner_email=? AND archived=0`,
    entry, id, owner,
  );
  if (!result.changes) notFound();
  revalidatePath("/pets/" + id);
}

export async function markEvent(
  planId: string,
  day: string,
  slot: string,
  form: FormData,
) {
  const owner = await requireOwner();
  const status = form.get("status");
  const database = await db();
  const current = today();
  const petId = await database.transaction(async (tx) => {
    const plan = (await getPlans(tx, owner, current)).find(
      (p) =>
        p.planId === planId &&
        p.slot === slot &&
        p.sourceDay === day &&
        (p.next === current || (p.parentId && p.triggerTime)),
    );
    if (!plan) notFound();

    if (status === "correct") {
      const time = text(form, "completedTime");
      const source = plan.parentId ?? planId;
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
      await tx.run(
        `UPDATE events SET completed_at=datetime(?, '-4 hours')
         WHERE plan_id=? AND day=? AND slot=? AND status='done'`,
        day + " " + time + ":00", source, day, slot,
      );
    } else if (status === "undo") {
      // A completed follow-up must be undone explicitly before its trigger.
      await tx.run(
        `DELETE FROM events WHERE plan_id=? AND day=? AND slot=? AND NOT EXISTS (
           SELECT 1 FROM plans child JOIN events outcome ON child.id=outcome.plan_id
           WHERE child.parent_id=? AND child.pet_id=? AND outcome.day=? AND outcome.slot=?
         )`,
        planId, day, slot, planId, plan.petId, day, slot,
      );
    } else if (status === "done" || status === "skipped") {
      await tx.run(
        `INSERT INTO events(plan_id,day,slot,status,completed_at)
         VALUES(?,?,?,?,CASE WHEN ?='done' THEN CURRENT_TIMESTAMP END)
         ON CONFLICT(plan_id,day,slot) DO NOTHING`,
        planId, day, slot, status, status,
      );
    }
    return plan.petId;
  });
  if (!petId) return;
  revalidatePath("/");
  revalidatePath("/pets/" + petId);
  revalidatePath("/pets");
  revalidatePath("/upcoming");
}
