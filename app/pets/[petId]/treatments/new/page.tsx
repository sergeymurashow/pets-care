import Link from "next/link";
import { today } from "@/app/data";
import { getPlanEditor } from "@/app/plan-data";
import { PlanForm } from "@/app/plan-form";

export default async function NewTreatment({
  params,
}: {
  params: Promise<{ petId: string }>;
}) {
  const { petId } = await params;
  const { pet, parents } = await getPlanEditor(petId, null);
  return (
    <>
      <Link className="back" href={`/pets/${pet.id}`}>
        ← {pet.name}
      </Link>
      <h1>Новый план</h1>
      <PlanForm
        petId={pet.id}
        today={today()}
        parents={parents}
      />
    </>
  );
}
