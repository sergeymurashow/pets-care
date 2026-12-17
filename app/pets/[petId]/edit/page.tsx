import Link from "next/link";
import { getPet, getSpecies, today } from "@/app/data";
import { PetForm } from "@/app/pet-form";

export default async function EditPetPage({
  params,
}: {
  params: Promise<{ petId: string }>;
}) {
  const { petId } = await params;
  const { id, name, speciesId, birthISO, weight, food, walks } = await getPet(petId);

  return (
    <>
      <Link className="back" href={`/pets/${id}`}>
        ← {name}
      </Link>
      <h1>Редактирование питомца</h1>
      <PetForm
        pet={{ id, name, speciesId, birthISO, weight, food, walks }}
        maxDate={today()}
        speciesOptions={await getSpecies()}
      />
    </>
  );
}
