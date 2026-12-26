import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { createApp } from "../src/app.js";
import { openStore } from "../src/db.js";
import { ruleBased, type Extractor } from "../src/extract.js";

async function start(t: TestContext, extract: Extractor = ruleBased) {
  const store = openStore(":memory:");
  const server = createApp(store, extract).listen(0);
  await new Promise((r) => server.once("listening", r));
  t.after(() => { server.close(); store.close(); });
  const base = `http://localhost:${(server.address() as any).port}/students/s1`;
  return {
    post: (body: string) => fetch(`${base}/updates`, { method: "POST", headers: { "content-type": "application/json" }, body }),
    note(note: string) { return this.post(JSON.stringify({ note })); },
    profile: () => fetch(`${base}/profile`),
  };
}

test("a normal note updates the profile and logs its source", async (t) => {
  const api = await start(t);
  const res = await api.note("I dropped biology club, built a Discord bot in TypeScript, and now want a remote backend internship.");
  assert.equal(res.status, 201);
  const { profile, recentChanges } = (await (await api.profile()).json()) as any;
  assert.equal(profile.skills[0].name, "TypeScript");
  assert.equal(profile.experiences[0].name, "Discord bot in TypeScript");
  assert.equal(profile.goals[0].name, "remote backend internship");
  assert.equal(profile.interests[0].status, "dropped");
  assert.equal(recentChanges.length, 4);
  assert.match(recentChanges[0].note, /Discord/);
});

test("repeats add nothing and a change of mind keeps history", async (t) => {
  const api = await start(t);
  await api.note("I want a frontend internship");
  assert.equal(((await (await api.note("I want a frontend internship")).json()) as any).duplicate, true);
  await api.note("I no longer want a frontend internship");
  const { profile, recentChanges } = (await (await api.profile()).json()) as any;
  assert.equal(profile.goals.length, 1);
  assert.equal(profile.goals[0].status, "dropped");
  assert.equal(recentChanges.length, 2);
});

test("bad input and bad AI output are rejected without saving", async (t) => {
  const api = await start(t, async () => "```json {oops");
  assert.equal((await api.note("   ")).status, 400);
  assert.equal((await api.note("x".repeat(2001))).status, 413);
  assert.equal((await api.post("{broken")).status, 400);
  t.mock.method(console, "error", () => {});
  assert.equal((await api.note("I love chess")).status, 502);
  assert.equal((await api.profile()).status, 404);
});

test("negated sentences are not saved as positives", async () => {
  assert.deepEqual(JSON.parse(await ruleBased("I never built anything")).items, []);
  assert.deepEqual(JSON.parse(await ruleBased("I don't like Python anymore")).items,
    [{ category: "interests", name: "Python", status: "dropped" }]);
});
