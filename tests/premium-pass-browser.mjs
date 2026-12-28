const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
import assert from "node:assert/strict";
const { onboardingFixture } = await import(
  process.cwd() + "/tests/fixtures/onboardingEnv.mjs"
);
const { apiFixture } = await import(
  process.cwd() + "/tests/helpers/api-fixture.mjs"
);
const origin = process.env.LORE_TEST_ORIGIN || "http://127.0.0.1:5437";
const f = await onboardingFixture(),
  userId = "pass-qa";
f.addUser(userId, 12500);
f.db.exec("UPDATE users SET username_set=1");
for (let i = 1; i <= 9; i++)
  f.db
    .prepare("INSERT INTO duel_reward_receipts VALUES(?,?,?,'online',0,?)")
    .run(userId, "duel-" + i, "2026-12-22", Date.now());
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--disable-quic", "--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1440, height: 855 } });
p.setDefaultTimeout(18000);
const errors = [],
  files = new Set();
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.log("error", e.message.slice(0, 180));
});
p.on("response", (r) => {
  if (r.status() >= 400) console.log("http", r.status(), r.url().slice(-78));
  if (r.headers()["content-type"]?.startsWith("image"))
    files.add(new URL(r.url()).pathname);
});
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 140));
});
await p.addInitScript(
  (lang) => localStorage.setItem("lore_lang", lang),
  process.env.LANGCODE || "ja",
);
await apiFixture(p, async (req) => {
  const path = new URL(req.url).pathname.slice(4);
  if (path === "/auth/me" || path.startsWith("/collection")) {
    const res = await f.call(path, req.body ?? undefined, userId);
    if (!res.ok) throw Error("bad status " + res.status + " " + path);
    return res.json();
  }
  if (path === "/geo") return { country: "JP" };
  if (path === "/onboarding") return { stage: "complete" };
  if (path === "/gifts")
    return { items: [], unreadCount: 0, pendingCount: 0, pendingAmount: 0 };
  if (path === "/rewards/progression")
    return {
      credits: 12500,
      resetsAt: Date.now() + 86400000,
      daily: {
        quest: {
          kind: "starterWin",
          card: "STARTER_CHEST",
          reward: 500,
          target: 3,
        },
        progress: 3,
        claimed: false,
      },
      bot: {},
      online: 0,
      ranked: 0,
    };
  if (path === "/rank/me")
    return {
      rating: {
        season: "2026-12",
        mmr: 1000,
        wins: 0,
        losses: 0,
        peak_mmr: 1000,
        rank: 1,
        tier: "bronze",
      },
    };
  if (path === "/rewards/tutorial")
    return { keys: ["tuto:1", "tuto:10"], credits: 12500, offered: true };
  return {
    ok: true,
    keys: [],
    friends: [],
    incoming: [],
    outgoing: [],
    challenges: [],
  };
});
// All account operations run against the local fixture, even during live asset verification.
await p.route("**/api/**", (r) => r.abort());
const shot = async (name) => {
  await p.evaluate(() => document.fonts.ready);
  await p.mouse.move(1, 1);
  await p.waitForTimeout(400);
  await p.screenshot({
    path: "/tmp/market-" + (process.env.PREFIX || "qa") + name + ".jpg",
    quality: 88,
  });
};
const click = async (go) =>
  p
    .locator(
      ((await p.locator("#marketDialog[open]").count())
        ? "#marketDialog"
        : "#marketStage") +
        ' [data-go="' +
        go +
        '"]',
    )
    .first()
    .click();
try {
  await p.goto(origin, { waitUntil: "domcontentloaded", timeout: 45000 });
  const home = p.frameLocator("#nocturne-home");
  await p
    .locator("#nocturne-stage:not([hidden]):not([inert])")
    .waitFor({ timeout: 60000 });
  const open = async () => {
    await home.locator(".sigils [data-a=pass]").click();
    await home.locator(".gift-inbox.pass [data-details]").click();
    await p.locator("#wish .altar").waitFor();
  };
  await open();
  await shot("altar");
  assert.ok(
    [...files].some((n) => n.includes("attune-wish")),
    "season art loaded",
  );
  assert.equal(await p.locator(".altar .wRow").count(), 6);
  assert.equal(await p.locator(".altar .l1 .wGet").count(), 0);
  assert.equal(await p.locator(".altar .l1 .done").count(), 2);
  assert.match(await p.locator(".bonus b").innerText(), /60/);
  await click("bp:order");
  await p.locator(".passReceipt").waitFor();
  await shot("offer");
  assert.ok(await p.locator("[data-go=unavailable]").isDisabled());
  await click("cancel");
  for (const [width, height] of [
    [390, 844],
    [320, 640],
    [844, 390],
    [1024, 768],
    [1280, 720],
    [1440, 855],
  ]) {
    await p.setViewportSize({ width, height });
    for (const tab of ["rewards", "weekly", "daily"]) {
      await click("passTab:" + tab);
      await p.locator("#wish").evaluate(async () => document.fonts.ready);
      await shot(tab + width);
      assert.equal(
        await p
          .locator("#wish")
          .evaluate((el) => el.scrollWidth - el.clientWidth),
        0,
        tab + width,
      );
    }
  }
  await click("passXP:days");
  await shot("xp");
  await p.locator("#marketDialog .gain").waitFor();
  await click("cancel");
  await click("passXP:all");
  await p.locator("#marketDialog .gain").waitFor();
  await click("cancel");
  await click("passTab:weekly");
  await click("passXP:all");
  await p.locator("#marketDialog .gain").waitFor();
  await click("passTab:rewards");
  assert.equal(await p.locator(".rail .column").count(), 55);
  await p.locator(".levelJump").selectOption("50");
  await click("bp:item:104");
  await click("cancel");
  await click("bp:all");
  await p.locator("#marketDialog .loot").waitFor();
  await click("cancel");
  await click("bp:help");
  await click("bp:collection");
  await click("cancel");
  await click("back");
  f.db
    .prepare("INSERT INTO rewards VALUES(?,?,0,?)")
    .run(userId, "premium:library-01-festival", Date.now());
  await open();
  assert.equal(await p.locator(".l1 .wGet").count(), 2);
  await click("passXP:days:paid");
  await p.locator("#marketDialog .gain").waitFor();
  await click("cancel");
  await click("passXP:all");
  await p.locator("#marketDialog .gain").waitFor();
  await click("cancel");
  assert.equal(await p.locator(".l1 .got").count(), 2);
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    origin,
    [...files].filter((n) => n.includes("attune-wish") || n.includes("glass-")),
  );
} catch (error) {
  console.error(errors);
  await shot("failure");
  throw error;
} finally {
  await browser.close();
  await f.close();
}
