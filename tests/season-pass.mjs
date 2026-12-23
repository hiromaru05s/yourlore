import assert from "node:assert/strict";
import { onboardingFixture } from "./fixtures/onboardingEnv.mjs";

const f = await onboardingFixture(),
  original = Date.now;
const start = Date.parse("2026-12-22T00:00:00+09:00");
Date.now = () => start - 1000;
const request = (body, who = "alice") =>
  f.call("/collection/season", body, who);
const claim = (reward, extra = {}) =>
  request({
    season: "library-01-festival",
    account: "alice",
    reward,
    ...extra,
  });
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
  assert.equal((await claim(110)).status, 400);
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
  assert.equal((await me()).credits, 125);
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
  assert.equal(all.xp, 1100);
  assert.deepEqual(all.taken, [0, 2, 4, 5, 7, 9, 10]);
  assert.equal(all.credits, 825);
  assert.equal(all.orange, 100);
  assert.equal((await claim(1)).status, 400);
  assert.equal((await claim(55, { premium: true })).status, 403);
  assert.equal((await claim("all", { season: "library-01" })).status, 409);
  assert.deepEqual((await read(claim("all"))).granted, []);
  assert.equal((await me()).orange, 100);
  f.db
    .prepare("INSERT INTO rewards VALUES('alice','pass:library-01:3',0,?)")
    .run(start);
  assert.equal((await me()).orange, 110);
  for (let i = 0; i < 75; i++)
    f.db
      .prepare(
        "INSERT INTO duel_reward_receipts VALUES ('alice',?,'2026-12-22','bot',0,?)",
      )
      .run("extra" + i, start);
  const free = await read(claim("all"));
  assert.equal(free.xp, 5500);
  assert.equal(free.taken.length, 35);
  assert.equal(free.credits, 3825);
  assert.equal(free.orange, 310);
  assert.equal(free.premium, false);
  for (const n of [20, 30, 40, 50, 51, 52, 53, 54, 55])
    assert(free.taken.includes(n - 1));
  f.db
    .prepare(
      "INSERT INTO rewards VALUES('alice','premium:library-01-festival',0,?)",
    )
    .run(start);
  f.fail((sql) => sql.includes("INSERT OR IGNORE INTO rewards"));
  await assert.rejects(claim("all"));
  f.fail();
  assert.equal((await me()).credits, 3825);
  const paid = await read(claim("all"));
  assert.equal(paid.premium, true);
  assert.equal(paid.granted.length, 55);
  assert.equal(paid.taken.length, 90);
  assert.equal(paid.credits, 6075);
  assert.equal(paid.orange, 3310);
  assert.equal((await me()).orange, 3310);
  const grants = f.db
    .prepare(
      "SELECT key,amount FROM rewards WHERE user_id='alice' AND key GLOB 'pass:library-01-festival:*'",
    )
    .all();
  assert.equal(grants.length, 90);
  for (let level = 1; level <= 55; level++) {
    const lookup = (lane) =>
      grants.find(
        (r) => r.key === "pass:library-01-festival:" + lane + ":" + level,
      )?.amount;
    const special = level % 5 === 0;
    const freeBlue = [1, 3].includes(level % 5);
    assert.equal(
      lookup("free"),
      level > 50
        ? 50
        : level === 10
          ? 500
          : [15, 35].includes(level)
            ? 1000
            : special
              ? 0
              : freeBlue
                ? 50
                : undefined,
    );
    assert.equal(lookup("paid"), level > 50 ? 50 : freeBlue ? 100 : 0);
  }
  assert.deepEqual((await read(claim("all"))).granted, []);
  for (const lane of ["free", "paid"])
    for (let i = 51; i <= 55; i++)
      assert.equal(
        f.db
          .prepare("SELECT amount FROM rewards WHERE user_id='alice' AND key=?")
          .get("pass:library-01-festival:" + lane + ":" + i).amount,
        50,
      );
  assert.equal((await read(request(undefined, "bob"))).orange, 0);
  assert.equal((await read(request(undefined, "bob"))).credits, 500);
  console.log(
    "PASS season login, duel, daily, boundary, rollback, races, ownership, balances and cap",
  );
} finally {
  Date.now = original;
  await f.close();
}
