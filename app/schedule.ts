export const planTypes = [
  "Лечение",
  "Вакцинация",
  "Обработка",
  "Осмотр",
  "Уход",
  "Другое",
];

export type Schedule = {
  start: string;
  end: string | null;
  unit: "once" | "day" | "week" | "month" | "year";
  interval: number;
};

export function dateLabel(date: string) {
  return date.split("-").reverse().join(".");
}

export function frequency({ unit, interval }: Schedule) {
  if (unit === "once") return "Однократно";
  if (interval === 1)
    return {
      day: "Ежедневно",
      week: "Еженедельно",
      month: "Ежемесячно",
      year: "Ежегодно",
    }[unit];
  return (
    "Раз в " +
    interval +
    " " +
    { day: "дн.", week: "нед.", month: "мес.", year: "г." }[unit]
  );
}

// Anchor each occurrence to the original day, even after a shorter month.
export function nextDate(
  { start, end, unit, interval }: Schedule,
  from: string,
): string | null {
  if (end && from > end) return null;
  if (start >= from) return start;
  if (unit === "once") return null;
  const base = new Date(start);
  const target = new Date(from);
  let next: Date;
  if (unit === "day" || unit === "week") {
    const step = interval * (unit === "week" ? 7 : 1) * 86400000;
    next = new Date(+base + Math.ceil((+target - +base) / step) * step);
  } else {
    const step = interval * (unit === "year" ? 12 : 1);
    const months =
      (target.getUTCFullYear() - base.getUTCFullYear()) * 12 +
      target.getUTCMonth() -
      base.getUTCMonth();
    const at = (offset: number) => {
      const last = new Date(base);
      last.setUTCMonth(base.getUTCMonth() + offset + 1, 0);
      last.setUTCDate(Math.min(base.getUTCDate(), last.getUTCDate()));
      return last;
    };
    const offset = Math.ceil(months / step) * step;
    next = at(offset);
    if (next < target) next = at(offset + step);
  }
  const result = next.toISOString().slice(0, 10);
  return end && result > end ? null : result;
}
