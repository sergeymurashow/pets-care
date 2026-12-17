"use server";

import { planTypes } from "./schedule";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireOwner } from "./auth";
import { selectPet } from "./data";
import { db } from "./db";

const units = ["once", "day", "week", "month", "year"];
function isDate(value: string) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

const fields = [
  "task",
  "type",
  "start",
  "unit",
  "interval",
  "end",
  "dose",
  "condition",
  "notes",
  "parentId",
  "delayMinutes",
] as const;
export type PlanFormState = {
  error?: string;
  values?: Partial<Record<(typeof fields)[number], string>>;
};

async function updatePlan(
  tx: Pick<Awaited<ReturnType<typeof db>>, "all" | "get" | "run">,
  owner: string,
  petId: string,
  planId: string | null,
  form: FormData,
): Promise<PlanFormState | undefined> {
  const pet = await selectPet(tx, owner, petId);
  const current = pet.plans.find((p) => p.planId === planId);
  if (planId !== null && !current) notFound();
  const values = Object.fromEntries(
    fields.map((field) => {
      const value = form.get(field);
      return [field, typeof value === "string" ? value.trim() : ""];
    }),
  ) as Record<(typeof fields)[number], string>;
  const {
    task,
    type,
    start,
    unit,
    interval,
    end,
    dose,
    condition,
    notes,
    parentId,
    delayMinutes,
  } = values;
  const invalid = (error: string) => ({ error, values });
  if (!task || task.length > 120)
    return invalid("Укажи название длиной до 120 символов.");
  if (type !== current?.type && !planTypes.includes(type))
    return invalid("Выбери тип действия.");
  const parent = parentId
    ? pet.plans.find((plan) => plan.planId === parentId && !plan.parentId)
    : undefined;
  if (parentId && (!parent || parentId === planId)) {
    return invalid("Выбери самостоятельное действие этого питомца.");
  }
  if (
    parentId &&
    planId &&
    await tx.get("SELECT 1 FROM plans WHERE parent_id=? AND pet_id=?", planId, pet.id)
  )
    return invalid(
      "От этого плана зависят другие действия. Сначала измените их привязку.",
    );
  const delay = Number(delayMinutes);
  if (parent) {
    if (!/^\d{1,4}$/.test(delayMinutes) || delay < 1 || delay > 1440) {
      return invalid("Укажи задержку от 1 до 1440 минут.");
    }
  } else {
    if (!isDate(start)) return invalid("Укажи корректную дату начала.");

    if (!units.includes(unit)) return invalid("Выбери период повторения.");
    if (
      unit !== "once" &&
      (!/^\d{1,3}$/.test(interval) ||
        Number(interval) < 1 ||
        Number(interval) > 365)
    ) {
      return invalid("Укажи интервал от 1 до 365.");
    }
    if (unit !== "once" && end && (!isDate(end) || end < start)) {
      return invalid(
        "Дата окончания должна совпадать с датой начала или быть позже.",
      );
    }
  }
  if (dose.length > 120 || condition.length > 250 || notes.length > 5000) {
    return invalid("Сократи дозировку, условия или заметки.");
  }

  const times = parent ? [""] : form.getAll("time").map(String);
  const ids = parent ? [""] : form.getAll("slotId").map(String);
  if (
    !times.length ||
    times.some(
      (time) =>
        !(times.length === 1 && time === "") &&
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(time),
    )
  )
    return invalid("Укажите время каждого приёма.");
  if (new Set(times).size !== times.length)
    return invalid("Время приёмов должно отличаться.");
  const slots = times
    .map((time, index) => {
      const id = ids[index];
      return {
        time,
        id: id && current?.slotIds.includes(id) ? id : randomUUID(),
      };
    })
    .sort((a, b) => a.time.localeCompare(b.time));
  if (new Set(slots.map((s) => s.id)).size !== slots.length)
    return invalid("Обновите форму.");
  const schedule = {
    start: parent?.start ?? start,
    unit: parent?.unit ?? unit,
    interval: parent?.interval ?? (unit === "once" ? 1 : Number(interval)),
    end: parent ? parent.end : unit === "once" ? null : end || null,
  };
  const details = [
    task,
    type,
    schedule.start,
    JSON.stringify(slots),
    schedule.unit,
    schedule.interval,
    schedule.end,
    dose,
    condition,
    notes,
    parent?.planId ?? null,
    parent ? delay : 30,
  ] as const;
  if (planId === null) {
    await tx.run(
      `INSERT INTO plans (id, pet_id, task, type, start, slots, unit, interval, "end", dose, condition, notes, parent_id, delay_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      randomUUID(), pet.id, ...details,
    );
  } else {
    const result = await tx.run(
      `UPDATE plans SET task=?,type=?,start=?,slots=?,unit=?,interval=?,"end"=?,dose=?,condition=?,notes=?,parent_id=?,delay_minutes=?
       WHERE id=? AND pet_id=? AND archived=0`,
      ...details, planId, pet.id,
    );
    if (!result.changes) notFound();
    await tx.run(
      `UPDATE plans SET start=?,unit=?,interval=?,"end"=? WHERE parent_id=? AND pet_id=?`,
      schedule.start, schedule.unit, schedule.interval, schedule.end, planId, pet.id,
    );
  }
}

export async function savePlan(
  petId: string,
  planId: string | null,
  _: PlanFormState,
  form: FormData,
): Promise<PlanFormState> {
  const owner = await requireOwner();
  const database = await db();
  const result = await database.transaction((tx) => updatePlan(tx, owner, petId, planId, form));
  if (result) return result;
  revalidatePath("/pets/[petId]/treatments/[planId]", "page");
  revalidatePath("/");
  revalidatePath("/upcoming");
  revalidatePath("/pets");
  revalidatePath("/pets/" + petId);
  redirect(planId ? `/pets/${petId}/treatments/${planId}` : "/pets/" + petId);
}
