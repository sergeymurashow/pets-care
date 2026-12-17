"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { db } from "./db";

function refresh(petId: string) {
  revalidatePath("/");
  revalidatePath("/archive");
  revalidatePath("/pets");
  revalidatePath("/pets/" + petId);
  revalidatePath("/pets/[petId]/treatments/[planId]", "page");
  revalidatePath("/upcoming");
}

function refreshAfterDeletion(petId: string) {
  refresh(petId);
  revalidatePath(`/pets/${petId}/edit`);
  revalidatePath(`/pets/${petId}/treatments/new`);
  revalidatePath("/pets/[petId]/treatments/[planId]/edit", "page");
}

function deleteInTransaction(remove: (database: ReturnType<typeof db>) => void) {
  const database = db();
  database.exec("BEGIN IMMEDIATE");
  try {
    remove(database);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export async function archivePet(petId: string) {
  const result = db()
    .prepare("UPDATE pets SET archived = 1 WHERE id = ?")
    .run(petId);
  if (!result.changes) notFound();
  refresh(petId);
  redirect("/pets");
}

export async function restorePet(petId: string) {
  const result = db()
    .prepare("UPDATE pets SET archived = 0 WHERE id = ?")
    .run(petId);
  if (!result.changes) notFound();
  refresh(petId);
}

export async function archivePlan(petId: string, planId: string) {
  const result = db()
    .prepare("UPDATE plans SET archived = 1 WHERE id = ? AND pet_id = ?")
    .run(planId, petId);
  if (!result.changes) notFound();
  refresh(petId);
  redirect("/pets/" + petId);
}

export async function restorePlan(petId: string, planId: string) {
  const result = db()
    .prepare("UPDATE plans SET archived = 0 WHERE id = ? AND pet_id = ?")
    .run(planId, petId);
  if (!result.changes) notFound();
  refresh(petId);
}

export async function setJournalArchived(
  petId: string,
  entryId: number,
  archived: boolean,
) {
  const result = db()
    .prepare("UPDATE journal SET archived = ? WHERE id = ? AND pet_id = ?")
    .run(Number(archived), entryId, petId);
  if (!result.changes) notFound();
  refresh(petId);
}

export async function deleteArchivedPet(petId: string, form: FormData) {
  if (form.get("confirmed") !== "yes") return;

  deleteInTransaction((database) => {
    const pet = database
      .prepare("SELECT id FROM pets WHERE id = ? AND archived = 1")
      .get(petId);
    if (!pet) notFound();

    database
      .prepare(
        "DELETE FROM events WHERE plan_id IN (SELECT id FROM plans WHERE pet_id = ?)",
      )
      .run(petId);
    database.prepare("DELETE FROM plans WHERE pet_id = ?").run(petId);
    database.prepare("DELETE FROM journal WHERE pet_id = ?").run(petId);
    database.prepare("DELETE FROM pets WHERE id = ?").run(petId);
  });
  refreshAfterDeletion(petId);
}

export async function deleteArchivedPlan(
  petId: string,
  planId: string,
  form: FormData,
) {
  if (form.get("confirmed") !== "yes") return;

  const planTree = `
    WITH RECURSIVE plan_tree(id) AS (
      SELECT id FROM plans WHERE id = ? AND pet_id = ? AND archived = 1
      UNION
      SELECT child.id FROM plans child JOIN plan_tree parent ON child.parent_id = parent.id
      WHERE child.pet_id = ?
    )
  `;
  deleteInTransaction((database) => {
    database
      .prepare(
        `${planTree} DELETE FROM events WHERE plan_id IN (SELECT id FROM plan_tree)`,
      )
      .run(planId, petId, petId);
    const deleted = database
      .prepare(
        `${planTree} DELETE FROM plans WHERE id IN (SELECT id FROM plan_tree)`,
      )
      .run(planId, petId, petId);
    if (!deleted.changes) notFound();
  });
  refreshAfterDeletion(petId);
}

export async function deleteArchivedEntry(
  petId: string,
  entryId: number,
  form: FormData,
) {
  if (form.get("confirmed") !== "yes") return;

  const deleted = db()
    .prepare("DELETE FROM journal WHERE id = ? AND pet_id = ? AND archived = 1")
    .run(entryId, petId);
  if (!deleted.changes) notFound();
  refresh(petId);
}
