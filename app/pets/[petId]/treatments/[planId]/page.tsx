import { archivePlan } from "@/app/archive-actions";
import { frequency, dateLabel } from "@/app/schedule";
import Link from "next/link";
import { getPet } from "@/app/data";
import { notFound } from "next/navigation";
export default async function Treatment({
  params,
}: PageProps<"/pets/[petId]/treatments/[planId]">) {
  const { petId, planId } = await params;
  const pet = await getPet(petId);
  const plan = pet.plans.find((p) => p.planId === planId);
  if (!plan) notFound();
  return (
    <>
      <Link className="back" href={`/pets/${pet.id}`}>
        ← {pet.name}
      </Link>
      <div className="page-heading">
        <h1>План лечения</h1>
        <Link className="primary" href={`/pets/${pet.id}/treatments/${planId}/edit`}>
          Редактировать план
        </Link>
      </div>
      <article className="panel">
        {Object.entries({
          Название: plan.task,
          Тип: plan.type,
          Доза: plan.dose || "—",
          Повтор: frequency(plan),
          Начало: plan.parentId
            ? `${plan.parentTask} · через ${plan.delayMinutes} мин. после выполнения`
            : dateLabel(plan.start) +
              (plan.times[0]
                ? " в " + plan.times.join(", ")
                : " · В течение дня"),
          Окончание: plan.end ? dateLabel(plan.end) : "—",
          Условия: plan.condition || "—",
          Заметки: plan.notes || "—",
        }).map(([key, value]) => (
          <div className="field" key={key}>
            <span>{key}</span>
            <b>{value}</b>
          </div>
        ))}
        <form
          className="actions"
          action={archivePlan.bind(null, pet.id, plan.planId)}
        >
          <button>Архивировать план</button>
        </form>
      </article>
    </>
  );
}
