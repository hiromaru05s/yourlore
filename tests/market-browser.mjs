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
const origin = process.env.LORE_TEST_ORIGIN || "http://127.0.0.1:4293";
const f = await onboardingFixture(),
  userId = "qa-market";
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
const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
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
  await p.waitForTimeout(520);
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
  const shop = p.frameLocator("#mode-client").locator("[data-action=shop]");
  const progressIcon = p.locator("#homeSeasonPass");
  const picker = p.frameLocator("#mode-client");
  await picker.locator("[data-route=lore]").waitFor({ timeout: 90000 });
  await p
    .locator(".screen-loader")
    .waitFor({ state: "detached", timeout: 90000 });
  await shot("picker");
  await picker.locator('[data-slide="0"]').click();
  await picker.locator(".mode-feature").click();
  await picker.locator('#season-info[open] [data-multi="season"]').click();
  await p.locator(".passProgress .dialLevel").waitFor();
  await click("back");
  await progressIcon.waitFor();
  await picker.locator(".multi-back").click();
  await picker.locator(".mode-feature").waitFor();
  assert(await progressIcon.isHidden());
  assert(await p.locator("#openQuests").isHidden());
  await picker.locator("[data-route=lore]").click();
  await progressIcon.waitFor();
  const passDot = p.locator("#homeSeasonPass[data-claimable]");
  const dailyDot = p.locator("#openQuests[data-claimable]");
  await passDot.waitFor();
  await dailyDot.waitFor();
  for (const item of [passDot, dailyDot]) {
    assert(
      await item.evaluate((el) => {
        const dot = getComputedStyle(el, "::after");
        return (
          dot.content !== "none" &&
          parseFloat(dot.width) >= 6 &&
          el.getAttribute("aria-label") !== el.title
        );
      }),
    );
  }
  await shot("shortcuts");
  const shortcut = await progressIcon.boundingBox();
  const quests = p.locator("#openQuests");
  const daily = await quests.boundingBox();
  assert(
    shortcut.x === 0 &&
      daily.x === 0 &&
      daily.y >= shortcut.y + shortcut.height,
  );
  await quests.click();
  await p.locator("#dailyReward[open]").waitFor();
  assert(
    await p
      .locator("#dailyReward")
      .evaluate((el) => el.contains(document.activeElement)),
  );
  assert.equal(await p.locator("#dailyReward .dq-task").count(), 1);
  await p.locator("#closeQuests").click();
  await p.locator("#dailyReward").waitFor({ state: "hidden" });
  await progressIcon.click();
  await p.locator(".passProgress .dialLevel").waitFor();
  await click("passTab:rewards");
  await click("bp:item:0");
  await click("bp:take:0");
  await p.locator("#marketDialog .loot").waitFor();
  await click("cancel");
  await click("back");
  // Other free levels remain available after an individual claim.
  await passDot.waitFor();
  await dailyDot.waitFor();
  await shop.click({ timeout: 90000 });
  await p.locator(".seasonTile").waitFor();
  await shot("home");
  assert.equal(await p.locator(".dailyItem").count(), 5);
  await click("pass");
  await shot("pass");
  assert.equal(await p.locator(".passOffer .premium.reward i").count(), 55);
  assert.equal(
    await p
      .locator(
        ".passOffer .reward:not(.premium) i,.progressLine,[data-go='bp:all']",
      )
      .count(),
    0,
  );
  await click("passTab:rewards");
  await click("bp:item:0");
  assert.equal(await p.locator("[data-go^='bp:take:']").count(), 0);
  await click("cancel");
  await click("bp:item:55");
  await p.locator("#marketDialog [data-go='bp:order']").waitFor();
  await click("bp:order");
  await shot("order");
  assert(await p.locator("[data-go=unavailable]").isDisabled());
  await click("cancel");
  await click("back");
  await click("back");
  await progressIcon.click();
  await p.locator(".passProgress").waitFor();
  await shot("progress");
  await click("bp:order");
  await click("offer");
  await p.locator(".passOffer").waitFor();
  await click("back");
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [740, 360],
    [844, 390],
    [960, 640],
    [1280, 720],
    [1440, 810],
  ]) {
    await p.setViewportSize({ width, height });
    for (const tab of ["rewards", "weekly", "daily"]) {
      await click("passTab:" + tab);
      const issues = await p
        .locator(".passProgress")
        .evaluate((el) =>
          [
            el,
            ...el.querySelectorAll(
              ".passTabs,.laneHead,.wRow,.desc,.bottom,.passTab,.wState,.wXP,.wGet",
            ),
          ]
            .filter(
              (a) =>
                a.scrollWidth > a.clientWidth + 2 ||
                (a!==el && a.scrollHeight > a.clientHeight + 2),
            )
            .map((a) => [
              a.className,
              a.scrollWidth - a.clientWidth,
              a.scrollHeight - a.clientHeight,
            ]),
        );
      if ([320, 390, 844, 1440].includes(width)) await shot(tab + width);
      assert.deepEqual(
        issues,
        [],
        tab + " " + width + " " + JSON.stringify(issues),
      );
    }
  }
  assert.equal(await p.locator(".l1 .wGet").count(),0);
  assert.equal(await p.locator(".wRow").count(),6);
  await shot("locked");
  await click("bp:help");
  await click("bp:quest");
  await shot("quest");
  await click("cancel");
  await click("passXP:days");
  await p.locator("#marketDialog .gain").waitFor();
  await click("cancel");
  assert.equal(await p.locator(".wRow.got").count(), 1);
  await shot("daily-before-unlock");
  await click("passXP:duels");
  await p.locator("#marketDialog .gain").waitFor();
  assert.equal(await p.locator("#marketDialog .unlockArt").count(),0);
  await shot("levelup");
  await click("cancel");
  assert(await p.locator('[data-go="passXP:all"]').isDisabled());
  await click("passTab:weekly");
  await click("passXP:all");
  await p.locator("#marketDialog .gain").waitFor();
  await click("passTab:rewards");
  assert.equal(await p.locator(".level b").first().innerText(), "7");
  assert.equal(await p.locator(".rail .column").count(),55);
  assert.equal(await p.locator(".rail .emptyReward").count(),20);
  await p.locator(".levelJump").selectOption("50");
  await shot("end");
  await click("bp:item:104");
  assert.match(await p.locator("#marketDialog h2").innerText(),/ルミ|Lumi|루미/);
  await click("cancel");
  await click("bp:all");
  await p.locator("#marketDialog .loot").waitFor();
  await click("cancel");
  assert.equal(await p.locator(".wPrize.got").count(), 4);
  await click("bp:help");
  await click("bp:collection");
  await click("cancel");
  await click("back");
  await dailyDot.waitFor();
  await shot("lobby");
  assert(
    await passDot.isHidden(),
    "claiming all free rewards clears only the pass dot",
  );
  assert(await dailyDot.isVisible());
  await shop.click();
  await p.locator(".dailyItem").first().click();
  await shot("detail");
  await p.locator('#marketDialog [data-go^="confirm:"]').first().click();
  await p.locator('#marketDialog [data-go^="buy:"]').click();
  await p.locator("#marketDialog .buttons button:only-child").waitFor();
  await click("cancel");
  await click("history");
  await p.locator("#marketDialog[open]").waitFor();
  await click("cancel");
  const marketRoot = await p.locator("#marketRoot").elementHandle();
  const checkTab = async (key, selector) => {
    await click(key);
    await p.locator(selector).first().waitFor();
    assert(await marketRoot.evaluate(el => el.isConnected));
    assert.equal(await p.locator("#marketStage nav [aria-pressed=true]").getAttribute("data-go"), key);
    assert.equal(await p.locator(".shop-categories").count(), 0);
    assert(await p.locator("#marketStage footer [data-go=history]").isVisible());
    assert(await p.locator("#marketStage .wallet").isVisible());
  };
  await checkTab("starter", "[data-buy-starter]");
  await shot("starter");
  await checkTab("gacha", "[data-info=rates]");
  const furniture = p.locator(".marketCatalog [data-info=cosmetic] img");
  await furniture.nth(2).waitFor();
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1440, 810]]) {
    await p.setViewportSize({ width, height });
    assert(await furniture.evaluateAll(images => images.every(image => {
      const box = image.getBoundingClientRect();
      const button = image.closest("button").getBoundingClientRect();
      return box.width > 0 && box.left >= button.left && box.right <= button.right &&
        box.bottom <= button.bottom;
    })), "furniture stays in its prize button at " + width);
    assert(await p.locator(".marketCatalog button[data-info]").evaluateAll(buttons => {
      const luminance = rgb => rgb.match(/\d+/g).slice(0, 3).reduce((sum, v, i) => {
        const c = v / 255;
        return sum + [0.2126, 0.7152, 0.0722][i] *
          (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      }, 0);
      return buttons.every(button => {
        const style = getComputedStyle(button);
        const fg = luminance(style.color), bg = luminance(style.backgroundColor);
        return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05) >= 4.5;
      });
    }), "readable gacha labels at " + width);
    await p.locator("[data-pull='10']").click({ trial: true });
  }
  await p.locator("[data-info=rates]").click();
  await p.locator(".gacha-dialog [data-close]").first().click();
  await checkTab("accessories", "[data-buy-frame]");
  await checkTab("market", ".seasonTile");
  await p.locator(".leaf[data-go=gacha]").click();
  await p.locator("[data-pull='10']").waitFor();
  await checkTab("starter", "[data-buy-starter]");
  await checkTab("market", ".seasonTile");
  assert.equal(
    (await p.locator(".wallet .lds-wallet").first().innerText()).replace(
      /\D/g,
      "",
    ),
    "12550",
  );
  for (const [width, height] of [
    [1280, 720],
    [960, 640],
    [844, 390],
    [740, 360],
    [390, 844],
    [320, 568],
  ]) {
    await p.setViewportSize({ width, height });
    if (width === 390) await shot("mob");
    await click("pass");
    if (width === 390 || width === 844) await shot("pass" + width);
    const clipped = await p
      .locator(".reward .lds-wallet")
      .evaluateAll((items) =>
        items.some(
          (el) =>
            el.getBoundingClientRect().bottom >
            el.closest("button").getBoundingClientRect().bottom + 1,
        ),
      );
    assert(!clipped, "clipped wallet " + width);
    const bad = await p
      .locator(".passActions button")
      .evaluateAll((arr) =>
        arr.some((el) => el.getBoundingClientRect().right > innerWidth + 2),
      );
    if (bad) throw Error("overflow " + width);
    const buy = await p.locator(".offerBuy").boundingBox();
    const footer = await p.locator("#marketStage footer").boundingBox();
    assert(
      buy.y + buy.height <= footer.y + 1,
      "purchase button above footer " + width,
    );
    if (width === 320 || width === 740) {
      await click("bp:order");
      await p.locator("#marketDialog [data-go=unavailable]").waitFor();
      assert(
        await p
          .locator("#marketDialog")
          .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
        "order fits " + width,
      );
      await click("cancel");
    }
    await click("market");
  }
  await click("back");
  await shop.waitFor();
  await progressIcon.click();
  await click("passTab:rewards");
  await p.locator(".passProgress .wPrize.got").first().waitFor();
  assert.equal(await p.locator(".wPrize.got").count(), 4);
  await click("back");
  await p
    .frameLocator("#mode-client")
    .locator(".orange b")
    .getByText("100")
    .waitFor();
  assert(files.has("/art/lounge/icons/shard-blue.svg"));
  assert(files.has("/art/lounge/icons/shard-orange.svg"));
  assert(files.has("/art/lounge/v1/library.webp"));
  assert(!files.has("/art/market/season.webp"));
  assert(files.has("/art/market/noel.webp"));
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    origin,
    "season and market, claims, special rewards, purchases, links, wallet, sizes",
  );
} catch (e) {
  await shot("failure");
  console.log(
    (await p.locator("body").innerText()).slice(0, 200),
    p.frames().map((fr) => fr.url().slice(0, 80)),
  );
  console.log(e.message.slice(0, 580));
  process.exitCode = 1;
} finally {
  await browser.close();
  await f.close();
}
