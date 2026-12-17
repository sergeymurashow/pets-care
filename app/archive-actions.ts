"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireOwner } from "./auth";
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

async function setPetArchived(petId: string, archived: boolean) {
  const owner = await requireOwner();
  const database = await db();
  const result = await database.run(
    "UPDATE pets SET archived=? WHERE id=? AND owner_email=?",
    Number(archived), petId, owner,
  );
  if (!result.changes) notFound();
  refresh(petId);
}

export async function archivePet(petId: string) {
  await setPetArchived(petId, true);
  redirect("/pets");
}

export async function restorePet(petId: string) {
  await setPetArchived(petId, false);
}

async function setPlanArchived(petId: string, planId: string, archived: boolean) {
  const owner = await requireOwner();
  const database = await db();
  const result = await database.run(
    `UPDATE plans SET archived=? WHERE id=? AND pet_id=?
     AND EXISTS (SELECT 1 FROM pets WHERE id=plans.pet_id AND owner_email=?)`,
    Number(archived), planId, petId, owner,
  );
  if (!result.changes) notFound();
  refresh(petId);
}

export async function archivePlan(petId: string, planId: string) {
  await setPlanArchived(petId, planId, true);
  redirect("/pets/" + petId);
}

export async function restorePlan(petId: string, planId: string) {
  await setPlanArchived(petId, planId, false);
}

export async function setJournalArchived(
  petId: string,
  entryId: number,
  archived: boolean,
) {
  const owner = await requireOwner();
  if (!Number.isSafeInteger(entryId) || typeof archived !== "boolean") notFound();
  const database = await db();
  const result = await database.run(
    `UPDATE journal SET archived=? WHERE id=? AND pet_id=?
     AND EXISTS (SELECT 1 FROM pets WHERE id=journal.pet_id AND owner_email=?)`,
    Number(archived), entryId, petId, owner,
  );
  if (!result.changes) notFound();
  refresh(petId);
}

export async function deleteArchivedPet(petId: string, form: FormData) {
  const owner = await requireOwner();
  if (form.get("confirmed") !== "yes") return;

  const database = await db();
  await database.transaction(async (tx) => {
    const pet = await tx.get(
      "SELECT id FROM pets WHERE id=? AND owner_email=? AND archived=1",
      petId, owner,
    );
    if (!pet) notFound();

    await tx.run(
      "DELETE FROM events WHERE plan_id IN (SELECT id FROM plans WHERE pet_id=?)",
      petId,
    );
    await tx.run("DELETE FROM plans WHERE pet_id=?", petId);
    await tx.run("DELETE FROM journal WHERE pet_id=?", petId);
    await tx.run("DELETE FROM pets WHERE id=?", petId);
  });
  refreshAfterDeletion(petId);
}

export async function deleteArchivedPlan(
  petId: string,
  planId: string,
  form: FormData,
) {
  const owner = await requireOwner();
  if (form.get("confirmed") !== "yes") return;

  const planTree = `
    WITH RECURSIVE plan_tree(id) AS (
      SELECT plan.id FROM plans plan JOIN pets pet ON pet.id=plan.pet_id
      WHERE plan.id=? AND plan.pet_id=? AND plan.archived=1 AND pet.owner_email=?
      UNION
      SELECT child.id FROM plans child JOIN plan_tree parent ON child.parent_id=parent.id
      WHERE child.pet_id=?
    )
  `;
  const database = await db();
  await database.transaction(async (tx) => {
    await tx.run(
      `${planTree} DELETE FROM events WHERE plan_id IN (SELECT id FROM plan_tree)`,
      planId, petId, owner, petId,
    );
    const deleted = await tx.run(
      `${planTree} DELETE FROM plans WHERE id IN (SELECT id FROM plan_tree)`,
      planId, petId, owner, petId,
    );
    if (!deleted.changes) notFound();
  });
  refreshAfterDeletion(petId);
}

export async function deleteArchivedEntry(
  petId: string,
  entryId: number,
  form: FormData,
) {
  const owner = await requireOwner();
  if (form.get("confirmed") !== "yes") return;
  if (!Number.isSafeInteger(entryId)) notFound();

  const database = await db();
  const deleted = await database.run(
    `DELETE FROM journal WHERE id=? AND pet_id=? AND archived=1
     AND EXISTS (SELECT 1 FROM pets WHERE id=journal.pet_id AND owner_email=?)`,
    entryId, petId, owner,
  );
  if (!deleted.changes) notFound();
  refresh(petId);
}
