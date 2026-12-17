"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireOwner } from "./auth";
import { today } from "./data";
import { db } from "./db";

export async function savePet(
  petId: string | null,
  _previousError: string | null,
  form: FormData,
) {
  const owner = await requireOwner();
  if (petId !== null && (typeof petId !== "string" || !petId)) notFound();
  const fields = ["name", "species", "birth", "weight", "food", "walks"];
  const raw = fields.map((field) => form.get(field));
  if (!raw.every((value): value is string => typeof value === "string")) {
    return "Проверьте поля карточки питомца.";
  }

  const [name, species, birth, weight, food, walks] = raw.map((value) =>
    value.trim(),
  );
  if (!name || name.length > 100) return "Укажите имя длиной до 100 символов.";
  if (!species) return "Выберите вид питомца.";
  const rawSpeciesName = form.get("speciesName");
  const speciesName =
    typeof rawSpeciesName === "string" ? rawSpeciesName.trim().normalize() : "";
  if (species === "custom" && (!speciesName || speciesName.length > 80)) {
    return "Укажите название вида длиной до 80 символов.";
  }

  const parsedBirth = new Date(birth + "T00:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(birth) ||
    !Number.isFinite(parsedBirth.getTime()) ||
    parsedBirth.toISOString().slice(0, 10) !== birth ||
    birth < "0001-01-01" ||
    birth > today()
  ) {
    return "Укажите корректную дату рождения, не позднее сегодняшнего дня.";
  }
  if ([weight, food, walks].some((value) => value.length > 200)) {
    return "Вес, питание и прогулки могут содержать до 200 символов в каждом поле.";
  }

  const id = petId ?? randomUUID();
  const database = await db();
  const error = await database.transaction(async (tx) => {
    if (petId && !await tx.get(
      "SELECT id FROM pets WHERE id=? AND owner_email=? AND archived=0",
      petId, owner,
    )) notFound();

    let speciesId = species;
    if (species === "custom") {
      const nameKey = speciesName.toLowerCase().normalize();
      const existing = await tx.get<{ id: string }>(
        `SELECT id FROM species WHERE name_key=? AND owner_email IN ('',?)
         ORDER BY owner_email DESC LIMIT 1`,
        nameKey, owner,
      );
      speciesId = existing?.id ?? randomUUID();
      if (!existing) {
        await tx.run(
          "INSERT INTO species(id,name,name_key,owner_email) VALUES(?,?,?,?)",
          speciesId, speciesName, nameKey, owner,
        );
      }
    } else if (!await tx.get(
      "SELECT id FROM species WHERE id=? AND owner_email IN ('',?)",
      species, owner,
    )) {
      return "Выберите вид питомца.";
    }

    const details = [name, speciesId, birth, weight, food, walks, id] as const;
    if (petId) {
      const { changes } = await tx.run(
        `UPDATE pets SET name=?,species_id=?,birth=?,weight=?,food=?,walks=?
         WHERE id=? AND owner_email=? AND archived=0`,
        ...details, owner,
      );
      if (!changes) notFound();
    } else {
      await tx.run(
        "INSERT INTO pets(name,species_id,birth,weight,food,walks,id,owner_email) VALUES(?,?,?,?,?,?,?,?)",
        ...details, owner,
      );
    }
  });
  if (error) return error;

  revalidatePath("/");
  revalidatePath("/pets");
  revalidatePath("/upcoming");
  revalidatePath("/pets/" + id, "layout");
  redirect("/pets/" + id);
}
