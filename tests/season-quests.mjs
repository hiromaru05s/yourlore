import assert from "node:assert/strict";
import { onboardingFixture } from "./fixtures/onboardingEnv.mjs";
const f = await onboardingFixture(),
  clock = Date.now;
const time = (date) => Date.parse(date + "T00:00:00+09:00");
let now = time("2026-12-22");
Date.now = () => now;
const call = (data, uid = "alice") => f.call("/collection/season", data, uid);
const ok = async (req) => {
  const res = await req;
  assert.equal(res.status, 200);
  return res.json();
};
const post = (period, start, quest, extras = {}) =>
  call({
    account: "alice",
    season: "library-01-festival",
    period,
    start,
    quest,
    ...extras,
  });
const daily = (q, extra) => post("daily", "2026-12-22", q, extra);
const weekly = (q, extra) => post("weekly", "2026-12-21", q, extra);
const play = (id, at = now, user = "alice") =>
  f.db
    .prepare("INSERT INTO duel_reward_receipts VALUES(?,?,?,'online',0,?)")
    .run(user, id, "2026-12-22", at);
const home = (key, at = now, user = "alice") =>
  f.db
    .prepare("INSERT INTO rewards VALUES(?,?,100,?)")
    .run(user, "daily:" + key, at);
const login = async () => ok(f.call("/auth/me", undefined, "alice"));
try {
  f.addUser("alice", 80);
  f.addUser("bob", 25);
  f.db.prepare("UPDATE sessions SET expires_at=?").run(now + 20 * 86400000);
  play("prelaunch", now - 1);
  home("prelaunch", now - 1);
  await login();
  const first = await ok(call());
  assert.equal(first.resetsAt, time("2026-12-23"));
  assert.equal(first.quests.daily.start, "2026-12-22");
  assert.equal(first.quests.weekly.start, "2026-12-21");
  assert.deepEqual(
    first.quests.weekly.items.map((i) => i.progress),
    [1, 0, 0],
  );
  for (const [q, status] of [
    [daily("duels", { progress: 2, xp: 999 }), 409],
    [daily("days", { account: "bob" }), 409],
    [daily("days", { season: "old" }), 409],
    [daily("days", { reward: 0 }), 400],
    [daily("unknown"), 400],
    [daily("days", { paid: true, premium: true }), 403],
    [daily("days", { paid: "true" }), 400],
    [daily("days", { paid: "both" }), 400],
    [daily("all", { paid: "both" }), 403],
    [post("all", "2026-12-22", "all"), 400],
    [weekly("days"), 409],
  ]) {
    assert.equal((await q).status, status);
  }
  play("one");
  play("two");
  home("1");
  home("2");
  const all = await Promise.all([
    ok(daily("duels", { xp: 9999 })),
    ok(daily("all")),
  ]);
  assert.equal(
    all.reduce((s, x) => s + x.grantedXP, 0),
    90,
  );
  const after = await ok(daily("all"));
  assert.equal(after.grantedXP, 0);
  assert.equal(after.xp, 390);
  assert.equal(after.credits, 80);
  assert.equal(after.orange, 0);
  assert.deepEqual(after.taken, []);
  assert.deepEqual(
    after.quests.daily.items.map((q) => [q.target, q.xp, q.claimed]),
    [
      [2, 40, true],
      [2, 30, true],
      [1, 20, true],
    ],
  );
  assert.equal((await ok(call(undefined, "bob"))).xp, 0);
  now = first.resetsAt;
  await login();
  assert.equal((await daily("days")).status, 409);
  const second = await ok(call());
  assert.equal(second.xp, 490);
  assert.deepEqual(
    second.quests.daily.items.map((q) => q.progress),
    [0, 0, 1],
  );
  assert(!second.quests.daily.items.some((q) => q.claimed));
  assert.deepEqual(
    second.quests.weekly.items.map((q) => q.progress),
    [2, 2, 2],
  );
  now += 86400000;
  await login();
  f.fail((s) => s.includes("INSERT OR IGNORE INTO rewards"));
  await assert.rejects(weekly("days"));
  f.fail();
  assert.equal((await ok(call())).xp, 590);
  assert.equal((await ok(weekly("days"))).grantedXP, 60);
  assert.equal((await ok(weekly("days"))).grantedXP, 0);
  now = time("2026-12-28") - 1;
  assert.equal((await ok(call())).quests.weekly.items[0].claimed, true);
  now++;
  assert.equal((await weekly("days")).status, 409);
  const next = await ok(call());
  assert.equal(next.quests.weekly.start, "2026-12-28");
  assert.equal(next.xp, 650);
  assert.deepEqual(
    next.quests.weekly.items.map((q) => q.progress),
    [0, 0, 0],
  );
  for (let i = 0; i < 7; i++) play("b" + i, now, "bob");
  for (let i = 0; i < 5; i++) home("b" + i, now, "bob");
  const bob = await ok(
    call(
      {
        account: "bob",
        season: "library-01-festival",
        period: "weekly",
        start: "2026-12-28",
        quest: "all",
      },
      "bob",
    ),
  );
  assert.equal(bob.xp, 750);
  assert.equal(bob.grantedXP, 130);
  assert.equal(bob.credits, 25);
  assert.equal(bob.premium, false);
  assert.equal(bob.quests.daily.paidItems[0].progress, 3);
  assert.equal(bob.quests.daily.paidItems[0].claimed, false);
  f.db
    .prepare(
      "INSERT INTO rewards VALUES('alice','premium:library-01-festival',0,?)",
    )
    .run(now);
  for (let i = 0; i < 80; i++) play("a" + i);
  home("3");
  const cap = await ok(post("daily", "2026-12-28", "duels"));
  assert.equal(cap.grantedXP, 10);
  assert.equal(cap.xp, 5500);
  await login();
  assert.equal((await ok(post("daily", "2026-12-28", "all"))).grantedXP, 0);
  assert.equal((await ok(call())).xp, 5500);
  f.db
    .prepare(
      "INSERT INTO rewards VALUES('bob','premium:library-01-festival',0,?)",
    )
    .run(now);
  const bobQuest = (paid) =>
    ok(
      call(
        {
          season: "library-01-festival",
          account: "bob",
          period: "daily",
          start: "2026-12-28",
          quest: "duels",
          paid,
        },
        "bob",
      ),
    );
  const bonus = await bobQuest(true);
  assert.equal(bonus.grantedXP, 50);
  assert.equal(bonus.quests.daily.paidItems[0].claimed, true);
  assert.equal(bonus.quests.daily.items[0].claimed, false);
  assert.equal((await bobQuest(true)).grantedXP, 0);
  assert.equal((await bobQuest(false)).grantedXP, 40);
  assert.equal((await ok(call(undefined, "bob"))).xp, 840);
  const combined = () =>
    ok(
      call(
        {
          season: "library-01-festival",
          account: "bob",
          period: "daily",
          start: "2026-12-28",
          quest: "all",
          paid: "both",
        },
        "bob",
      ),
    );
  const pair = await Promise.all([combined(), combined()]);
  assert.equal(pair[0].grantedXP + pair[1].grantedXP, 50);
  const final = await combined();
  assert.equal(final.grantedXP, 0);
  assert.equal(final.xp, 890);
  assert.equal(final.quests.daily.items[1].claimed, true);
  assert.equal(final.quests.daily.paidItems[1].claimed, true);
  assert.equal(final.quests.daily.paidItems[2].claimed, false);
  console.log(
    "PASS season quests, JST daily/Monday resets, retries, bonus cap and existing wallets",
  );
} finally {
  Date.now = clock;
  await f.close();
}
