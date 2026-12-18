export function Pet({ name }: { speciesId: string; name?: string }) {
  const [initial = "•"] = name?.trim().toLocaleUpperCase("ru") ?? "";

  return (
    <span className="pet-avatar" aria-hidden="true">
      {initial}
    </span>
  );
}
