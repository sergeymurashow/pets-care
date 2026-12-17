"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { today } from "./data";
import { db } from "./db";

export async function savePet(
  petId: string | null,
  _previousError: string | null,
  form: FormData,
) {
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
  const database = db();
  if (
    species !== "custom" &&
    !database.prepare("SELECT id FROM species WHERE id=?").get(species)
  ) {
    return "Выберите вид питомца.";
  }

  database.exec("BEGIN IMMEDIATE");
  try {
    let speciesId = species;
    if (species === "custom") {
      const nameKey = speciesName.toLowerCase().normalize();
      database
        .prepare(
          "INSERT INTO species(id,name,name_key) VALUES(?,?,?) ON CONFLICT(name_key) DO NOTHING",
        )
        .run(randomUUID(), speciesName, nameKey);
      const existing = database
        .prepare("SELECT id FROM species WHERE name_key=?")
        .get(nameKey) as { id: string };
      speciesId = existing.id;
    }

    const details = [name, speciesId, birth, weight, food, walks, id] as const;
    if (petId) {
      const { changes } = database
        .prepare(
          "UPDATE pets SET name=?,species_id=?,birth=?,weight=?,food=?,walks=? WHERE archived=0 AND id=?",
        )
        .run(...details);
      if (!changes) notFound();
    } else {
      database
        .prepare(
          "INSERT INTO pets(name,species_id,birth,weight,food,walks,id) VALUES(?,?,?,?,?,?,?)",
        )
        .run(...details);
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }

  revalidatePath("/");
  revalidatePath("/pets");
  revalidatePath("/upcoming");
  revalidatePath("/pets/" + id, "layout");
  redirect("/pets/" + id);
}
