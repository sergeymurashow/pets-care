"use client";

import { focusNextField } from "./next-field";
import { useActionState, useState } from "react";
import { planTypes } from "./schedule";
import type { PlanDefinition } from "./plan-data";
import { savePlan } from "./plan-actions";

export function PlanForm({
  petId,
  today,
  parents,
  plan,
}: {
  plan?: PlanDefinition;
  petId: string;
  today: string;
  parents: { planId: string; task: string }[];
}) {
  const [state, action, pending] = useActionState(
    savePlan.bind(null, petId, plan?.planId ?? null),
    {},
  );
  const [unit, setUnit] = useState<string>(plan?.unit ?? "once");
  const [parentId, setParentId] = useState(plan?.parentId ?? "");
  const [times, setTimes] = useState(
    () =>
      plan?.times.map((time, i) => ({ time, id: plan.slotIds[i] })) ?? [
        { time: "", id: "" },
      ],
  );
  const values =
    state.values ??
    (plan && {
      ...plan,
      end: plan.end ?? "",
    });
  return (
    <form className="editor" action={action} onKeyDown={focusNextField}>
      {state.error && <p role="alert">{state.error}</p>}
      <label>
        Название действия
        <input
          name="task"
          required
          maxLength={120}
          defaultValue={values?.task}
        />
      </label>
      <label>
        Тип действия
        <select name="type" defaultValue={values?.type || "Лечение"}>
          {plan && !planTypes.includes(plan.type) && (
            <option>{plan.type}</option>
          )}
          {planTypes.map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </label>
      {parents.length > 0 && (
        <label>
          Когда выполнять
          <select
            name="parentId"
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
          >
            <option value="">По своему расписанию</option>
            {parents.map((plan) => (
              <option key={plan.planId} value={plan.planId}>
                После «{plan.task}»
              </option>
            ))}
          </select>
        </label>
      )}
      {parentId ? (
        <label>
          Через сколько минут после выполнения
          <input
            name="delayMinutes"
            type="number"
            min={1}
            max={1440}
            required
            defaultValue={values?.delayMinutes || 30}
          />
        </label>
      ) : (
        <>
          <label>
            Дата начала
            <input
              name="start"
              type="date"
              required
              defaultValue={values?.start ?? today}
            />
          </label>
          <div>
            <p id="time-help">
              Для действия без точного времени оставьте единственное поле
              пустым.
            </p>
            {times.map(({ time, id }, index) => (
              <div className="time-row" key={index}>
                <input type="hidden" name="slotId" value={id} />
                <label>
                  {times.length === 1 ? "Время" : `Время ${index + 1}`}
                  <input
                    name="time"
                    type="time"
                    value={time}
                    required={times.length > 1}
                    aria-describedby="time-help"
                    onChange={(event) => {
                      const next = event.target.value;
                      setTimes((current) =>
                        current.map((value, position) =>
                          position === index ? { ...value, time: next } : value,
                        ),
                      );
                    }}
                  />
                </label>
                {times.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Убрать время ${index + 1}`}
                    onClick={() =>
                      setTimes((current) =>
                        current.filter((_, position) => position !== index),
                      )
                    }
                  >
                    Убрать
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setTimes((current) => [...current, { time: "", id: "" }])
              }
            >
              Добавить время
            </button>
          </div>
          <label>
            Повтор
            <select
              name="unit"
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
            >
              <option value="once">Однократно</option>
              <option value="day">По дням</option>
              <option value="week">По неделям</option>
              <option value="month">По месяцам</option>
              <option value="year">По годам</option>
            </select>
          </label>
          {unit !== "once" && (
            <>
              <label>
                Интервал повтора
                <input
                  name="interval"
                  type="number"
                  min={1}
                  max={365}
                  required
                  defaultValue={values?.interval || 1}
                />
              </label>
              <label>
                Дата окончания (необязательно)
                <input name="end" type="date" defaultValue={values?.end} />
              </label>
            </>
          )}
        </>
      )}
      <label>
        Дозировка
        <input name="dose" maxLength={120} defaultValue={values?.dose} />
      </label>
      <label>
        Условия
        <input
          name="condition"
          maxLength={250}
          defaultValue={values?.condition}
        />
      </label>
      <label>
        Заметки
        <textarea name="notes" maxLength={5000} defaultValue={values?.notes} />
      </label>
      <button className="primary" disabled={pending}>
        {plan ? "Сохранить изменения" : "Добавить план"}
      </button>
    </form>
  );
}
