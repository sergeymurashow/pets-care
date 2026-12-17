import Link from "next/link";
import { connection } from "next/server";
import { getSpecies, today } from "@/app/data";
import { PetForm } from "@/app/pet-form";

export default async function NewPetPage() {
  await connection();
  return (
    <>
      <Link className="back" href="/pets">
        ← Питомцы
      </Link>
      <h1>Новый питомец</h1>
      <PetForm maxDate={today()} speciesOptions={await getSpecies()} />
    </>
  );
}
