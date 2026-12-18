import Link from "next/link";
import { notFound } from "next/navigation";
import { today } from "@/app/data";
import { getPlanEditor } from "@/app/plan-data";
import { PlanForm } from "@/app/plan-form";

export default async function EditTreatment({
  params,
}: PageProps<"/pets/[petId]/treatments/[planId]/edit">) {
  const { petId, planId } = await params;
  const { plan, parents, hasChildren } = await getPlanEditor(petId, planId);
  if (!plan) notFound();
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
        parents={parents}
      />
    </>
  );
}
