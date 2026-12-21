import assert from "node:assert/strict";
import { onboardingFixture } from "./fixtures/onboardingEnv.mjs";

const f = await onboardingFixture(),
  original = Date.now;
const start = Date.parse("2026-12-22T00:00:00+09:00");
Date.now = () => start - 1000;
const request = (body, who = "alice") =>
  f.call("/collection/season", body, who);
const claim = (reward, extra = {}) =>
  request({ season: "library-01", account: "alice", reward, ...extra });
const read = async (r) => {
  const res = await r;
  assert.equal(res.status, 200);
  return res.json();
};
const me = async () =>
  (await read(f.call("/auth/me", undefined, "alice"))).user;
try {
  f.addUser("alice", 75);
  f.addUser("bob", 500);
  assert.equal((await request(undefined, "none")).status, 401);
  await me();
  Date.now = () => start;
  assert.equal((await read(request())).xp, 0);
  assert.equal((await claim(0, { xp: 1000 })).status, 409);
  assert.equal((await claim(10)).status, 400);
  assert.equal((await claim("all", { account: "bob" })).status, 409);
  assert.equal((await claim(1, { season: "other" })).status, 409);
  await me();
  await me();
  assert.equal((await read(request())).xp, 100);
  f.fail((s) => s.includes("UPDATE users SET credits"));
  await assert.rejects(claim(0));
  f.fail();
  assert.deepEqual((await read(request())).taken, []);
  const a = await Promise.all([
    read(claim(0, { amount: 99999 })),
    read(claim("all")),
  ]);
  assert.deepEqual(
    a.flatMap((r) => r.granted),
    [0],
  );
  assert.equal((await me()).credits, 275);
  f.db
    .prepare(
      "INSERT INTO duel_reward_receipts VALUES ('alice','duel','2026-12-22','bot',0,?)",
    )
    .run(start);
  f.db
    .prepare("INSERT INTO rewards VALUES('alice','daily:2026-12-22',100,?)")
    .run(start);
  assert.equal((await read(request())).xp, 200);
  for (let i = 23; i <= 31; i++)
    f.db.prepare("INSERT INTO user_days VALUES('alice',?)").run("2026-12-" + i);
  Date.now = () => start + 9 * 86400000;
  f.db.prepare("UPDATE sessions SET expires_at=?").run(Date.now() + 86400000);
  const all = await read(claim("all"));
  assert.equal(all.xp, 1000);
  assert.equal(all.taken.length, 10);
  assert.equal(all.credits, 1975);
  assert.equal(all.orange, 20);
  assert.deepEqual((await read(claim("all"))).granted, []);
  assert.equal((await me()).orange, 20);
  assert.equal((await read(request(undefined, "bob"))).orange, 0);
  assert.equal((await read(request(undefined, "bob"))).credits, 500);
  console.log(
    "PASS season login, duel, daily, boundary, rollback, races, ownership, balances and cap",
  );
} finally {
  Date.now = original;
  await f.close();
}
