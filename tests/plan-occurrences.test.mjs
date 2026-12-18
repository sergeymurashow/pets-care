import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

test("rescheduling a plan keeps outcomes on their original occurrences", async () => {
  // Node's test runner resolves the app's TypeScript and Next imports without bundling.
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "server-only") {
        return nextResolve("next/dist/compiled/server-only/empty.js", context);
      }
      if (context.parentURL?.endsWith(".ts")) {
        if (/^next\/[a-z]+$/.test(specifier)) return nextResolve(specifier + ".js", context);
        if (/^\.\/\w+$/.test(specifier)) return nextResolve(specifier + ".ts", context);
      }
      return nextResolve(specifier, context);
    },
  });
  const [{ getPlans }, { db }] = await Promise.all([
    import("../app/data.ts"),
    import("../app/db.ts"),
  ]).finally(() => hooks.deregister());

  const env = process.env;
  process.env = { PETSCARE_DB: ":memory:" };
  const database = await db().finally(() => { process.env = env; });
  const day = "2026-12-17";
  const tomorrow = "2026-12-18";
  const owner = "local";
  const petId = "1";
  const planId = "1";
  const childId = "follow-up";
  const slot = "initial";
  await database.run("UPDATE plans SET start=? WHERE id=?", day, planId);
  await database.run(
    `INSERT INTO plans(id,pet_id,task,slots,condition,dose,type,start,parent_id,delay_minutes)
     VALUES (?,?,'Follow-up','[{"id":"placeholder","time":""}]','','','Уход',?,?,30)`,
    childId, petId, day, planId,
  );
  await database.run(
    "INSERT INTO events VALUES (?, ?, ?, 'done', ?), (?, ?, ?, 'skipped', NULL)",
    planId, day, slot, day + " 19:50:00", childId, day, slot,
  );
  const history = () => database.all("SELECT * FROM events ORDER BY plan_id,day,slot");
  const originalHistory = await history();

  const [done] = await getPlans(database, owner, day, petId);
  assert.equal(done.planId, planId);
  assert.equal(done.next, day);
  assert.equal(done.sourceDay, day);
  assert.equal(done.status, "Выполнено");
  assert.equal(done.completedTime, "23:50");
  assert.equal(done.hasOutcome, 1);

  await database.run("UPDATE plans SET start=? WHERE id=?", tomorrow, planId);
  const projections = await getPlans(database, owner, day, petId);
  const pending = projections.find((plan) => plan.planId === planId);
  assert.equal(pending.slot, slot);
  assert.equal(pending.next, tomorrow);
  assert.equal(pending.status, null);
  assert.equal(pending.completedTime, null);
  assert.equal(pending.hasOutcome, 0);
  assert.equal(pending.sourceDay, tomorrow);

  const followUp = (await getPlans(database, owner, tomorrow, petId))
    .find((plan) => plan.planId === childId);
  assert.equal(followUp.next, tomorrow);
  assert.equal(followUp.time, "00:20");
  assert.equal(followUp.sourceDay, day);
  assert.equal(followUp.slot, slot);
  assert.equal(followUp.status, "Пропущено");
  assert.deepEqual(await history(), originalHistory);

  await database.run("INSERT INTO events VALUES (?, ?, ?, 'skipped', NULL)", planId, tomorrow, slot);
  const restored = (await getPlans(database, owner, day, petId))
    .find((plan) => plan.planId === planId);
  assert.equal(restored.status, "Пропущено");
});
