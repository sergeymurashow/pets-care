import "server-only";
import { notFound } from "next/navigation";
import { requireOwner } from "./auth";
import { db, type Queryable } from "./db";
import type { Schedule } from "./schedule";

export type PlanDefinition = Schedule & {
  planId: string;
  petId: string;
  notes: string;
  parentId: string | null;
  delayMinutes: number;
  times: string[];
  slotIds: string[];
  task: string;
  condition: string;
  dose: string;
  type: string;
};

type ParentOption = Schedule & Pick<PlanDefinition, "planId" | "task">;

export async function selectPlanEditor(
  database: Pick<Queryable, "all" | "get">,
  owner: string,
  petId: string,
  planId: string | null,
) {
  if (typeof petId !== "string" || !petId) notFound();
  const pet = await database.get<{ id: string; name: string }>(
    "SELECT id,name FROM pets WHERE id=? AND owner_email=? AND archived=0",
    petId, owner,
  );
  if (!pet) notFound();

  let plan: PlanDefinition | undefined;
  let hasChildren = false;
  if (planId !== null) {
    if (typeof planId !== "string" || !planId) notFound();
    const row = await database.get<
      Omit<PlanDefinition, "times" | "slotIds"> & { slots: string; hasChildren: number }
    >(
      `SELECT p.id AS planId,p.pet_id AS petId,p.task,p.type,p.start,p.unit,
        p.interval,p.end,p.slots,p.dose,p.condition,p.notes,p.parent_id AS parentId,
        p.delay_minutes AS delayMinutes,
        EXISTS(SELECT 1 FROM plans child WHERE child.parent_id=p.id AND child.pet_id=p.pet_id) AS hasChildren
      FROM plans p
      LEFT JOIN plans parent ON parent.id=p.parent_id AND parent.pet_id=p.pet_id
      WHERE p.id=? AND p.pet_id=? AND p.archived=0
        AND (p.parent_id IS NULL OR parent.archived=0)`,
      planId, pet.id,
    );
    if (!row) notFound();
    const { slots, hasChildren: childExists, ...definition } = row;
    const entries = JSON.parse(slots) as { id: string; time: string }[];
    plan = {
      ...definition,
      times: entries.map(({ time }) => time),
      slotIds: entries.map(({ id }) => id),
    };
    hasChildren = Boolean(childExists);
  }

  const parents = hasChildren ? [] : await database.all<ParentOption>(
    `SELECT id AS planId,task,start,unit,interval,"end"
    FROM plans
    WHERE pet_id=? AND archived=0 AND parent_id IS NULL AND (? IS NULL OR id<>?)
    ORDER BY task,id`,
    pet.id, planId, planId,
  );
  if (plan?.parentId && !parents.some((parent) => parent.planId === plan.parentId)) notFound();
  return { pet, plan, parents, hasChildren };
}

export async function getPlanEditor(petId: string, planId: string | null) {
  const owner = await requireOwner();
  const { parents, ...editor } = await selectPlanEditor(await db(), owner, petId, planId);
  return {
    ...editor,
    parents: parents.map(({ planId, task }) => ({ planId, task })),
  };
}
