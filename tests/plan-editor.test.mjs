import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

test("plan editing and saving work from definitions independently of the calendar", async (t) => {
  const env = process.env;
  process.env = { PETSCARE_DB: ":memory:" };
  t.after(() => { process.env = env; });
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "server-only") {
        return nextResolve("next/dist/compiled/server-only/empty.js", context);
      }
      if (context.parentURL?.endsWith(".ts")) {
        if (specifier === "next/cache") {
          // There is no Next request context for cache invalidation in this test.
          return nextResolve("data:text/javascript,export function revalidatePath() {}", context);
        }
        if (/^next\/[a-z]+$/.test(specifier)) return nextResolve(specifier + ".js", context);
        if (/^\.\/[\w-]+$/.test(specifier)) return nextResolve(specifier + ".ts", context);
      }
      return nextResolve(specifier, context);
    },
  });
  const [{ db }, { getPlanEditor, selectPlanEditor }, { savePlan }] = await Promise.all([
    import("../app/db.ts"),
    import("../app/plan-data.ts"),
    import("../app/plan-actions.ts"),
  ]).finally(() => hooks.deregister());
  const database = await db();
  const petId = "1";
  const parentId = "1";
  const childId = "child";
  const alternativeId = "alternative";
  const start = "2026-12-17";
  const notFound = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

  await database.run(
    `INSERT INTO plans(id,pet_id,task,slots,condition,dose,type,start,parent_id,archived)
    VALUES (?,?,'Dependent','[{"id":"dependent-slot","time":""}]','','','Уход',?,?,1),
      (?,?,'Alternative','[{"id":"other-slot","time":"10:00"}]','','','Уход',?,NULL,0),
      ('archived',?,'Archived','[{"id":"archived-slot","time":"10:00"}]','','','Уход',?,NULL,1)`,
    childId, petId, start, parentId, alternativeId, petId, start, petId, start,
  );
  await database.run("INSERT INTO events VALUES (?, ?, 'initial', 'skipped', NULL)", parentId, start);
  await database.run("ALTER TABLE events RENAME TO saved_history");
  const history = () => database.all("SELECT * FROM saved_history");
  const originalHistory = await history();

  const form = new FormData();
  for (const [field, value] of Object.entries({
    task: "Updated plan", type: "Уход", start, unit: "day", interval: "2",
    parentId: alternativeId, time: "10:30", slotId: "initial", delayMinutes: "40",
  })) {
    form.set(field, value);
  }

  const editor = await getPlanEditor(petId, parentId);
  assert.equal(editor.hasChildren, true);
  assert.deepEqual(editor.parents, []);
  assert.deepEqual(editor.plan.slotIds, ["initial"]);
  assert.deepEqual(
    (await getPlanEditor(petId, null)).parents.map((parent) => parent.planId).sort(),
    [parentId, alternativeId],
  );
  await assert.rejects(selectPlanEditor(database, "other@example.com", petId, parentId), notFound);
  await assert.rejects(getPlanEditor("2", parentId), notFound);
  await assert.rejects(savePlan("2", parentId, {}, form), notFound);

  const blocked = await savePlan(petId, parentId, {}, form);
  assert.match(blocked.error, /зависят другие действия/);
  assert.equal((await getPlanEditor(petId, parentId)).plan.parentId, null);

  form.delete("parentId");
  await assert.rejects(savePlan(petId, parentId, {}, form), { message: "NEXT_REDIRECT" });
  const updated = (await getPlanEditor(petId, parentId)).plan;
  assert.deepEqual(updated.slotIds, ["initial"]);
  assert.deepEqual(updated.times, ["10:30"]);
  assert.deepEqual(await history(), originalHistory);
  assert.deepEqual(
    { ...await database.get("SELECT start,interval FROM plans WHERE id=?", childId) },
    { start, interval: 2 },
  );

  await database.run("UPDATE plans SET archived=0 WHERE id=?", childId);
  await database.run("UPDATE plans SET archived=1 WHERE id=?", parentId);
  await assert.rejects(getPlanEditor(petId, childId), notFound);
  await assert.rejects(savePlan(petId, childId, {}, form), notFound);

  await database.run("UPDATE plans SET archived=0 WHERE id=?", parentId);
  const dependent = await getPlanEditor(petId, childId);
  assert.equal(dependent.plan.parentId, parentId);
  assert.deepEqual(dependent.parents.map((parent) => parent.planId).sort(), [parentId, alternativeId]);
  form.set("parentId", "archived");
  const invalidParent = await savePlan(petId, childId, {}, form);
  assert.match(invalidParent.error, /самостоятельное действие этого питомца/);
  form.set("parentId", parentId);
  await assert.rejects(savePlan(petId, childId, {}, form), { message: "NEXT_REDIRECT" });
  assert.deepEqual((await getPlanEditor(petId, childId)).plan.slotIds, ["dependent-slot"]);
  assert.deepEqual(await history(), originalHistory);

  await database.run("UPDATE pets SET archived=1 WHERE id=?", petId);
  await assert.rejects(getPlanEditor(petId, parentId), notFound);
  await assert.rejects(savePlan(petId, parentId, {}, form), notFound);
});
