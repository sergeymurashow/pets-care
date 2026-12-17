import Link from "next/link";
import { notFound } from "next/navigation";
import { getPet, today, parentOptions } from "@/app/data";
import { PlanForm } from "@/app/plan-form";

export default async function EditTreatment({
  params,
}: PageProps<"/pets/[petId]/treatments/[planId]/edit">) {
  const { petId, planId } = await params;
  const pet = await getPet(petId);
  const plan = pet.plans.find((p) => p.planId === planId);
  if (!plan) notFound();
  const hasChildren = pet.plans.some((p) => p.parentId === planId);
  return (
    <>
      <Link className="back" href={`/pets/${petId}/treatments/${planId}`}>
        ← {plan.task}
      </Link>
      <h1>Редактирование плана</h1>
      {hasChildren && (
        <p>Изменения расписания применятся и к зависимым действиям.</p>
      )}
      <PlanForm
        plan={plan}
        petId={petId}
        today={today()}
        parents={hasChildren ? [] : parentOptions(pet.plans, planId)}
      />
    </>
  );
}
