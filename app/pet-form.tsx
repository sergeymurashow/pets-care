"use client";

import { focusNextField } from "./next-field";
import { useActionState, useState } from "react";
import { savePet } from "./pet-actions";
import type { Species } from "./data";

type PetFields = {
  id: string;
  name: string;
  speciesId: string;
  birthISO: string;
  weight: string;
  food: string;
  walks: string;
};

export function PetForm({
  pet,
  maxDate,
  speciesOptions,
}: {
  pet?: PetFields;
  maxDate: string;
  speciesOptions: Species[];
}) {
  const [error, action, pending] = useActionState(
    savePet.bind(null, pet?.id ?? null),
    null,
  );
  const [name, setName] = useState(pet?.name ?? "");
  const [species, setSpecies] = useState(pet?.speciesId ?? "cat");
  const [speciesName, setSpeciesName] = useState("");
  const [birth, setBirth] = useState(pet?.birthISO ?? "");
  const [details, setDetails] = useState({
    weight: pet?.weight ?? "",
    food: pet?.food ?? "",
    walks: pet?.walks ?? "",
  });

  const detailLabels = {
    weight: "Вес",
    food: "Питание",
    walks: "Прогулки",
  } as const;

  return (
    <form className="editor" action={action} onKeyDown={focusNextField}>
      <label>
        Имя
        <input
          name="name"
          required
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label>
        Вид
        <select
          name="species"
          value={species}
          onChange={(event) => setSpecies(event.target.value)}
        >
          {speciesOptions.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
          <option value="custom">Добавить вид</option>
        </select>
      </label>
      {species === "custom" && (
        <label>
          Название вида
          <input
            name="speciesName"
            required
            maxLength={80}
            value={speciesName}
            onChange={(event) => setSpeciesName(event.target.value)}
          />
        </label>
      )}
      <label>
        Дата рождения
        <input
          type="date"
          name="birth"
          required
          min="0001-01-01"
          max={maxDate}
          value={birth}
          onChange={(event) => setBirth(event.target.value)}
        />
      </label>
      {(Object.keys(detailLabels) as (keyof typeof detailLabels)[]).map(
        (key) => (
          <label key={key}>
            {detailLabels[key]}
            <input
              name={key}
              maxLength={200}
              value={details[key]}
              onChange={(event) =>
                setDetails({ ...details, [key]: event.target.value })
              }
            />
          </label>
        ),
      )}
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={pending}>
        {pet ? "Сохранить изменения" : "Создать питомца"}
      </button>
    </form>
  );
}
