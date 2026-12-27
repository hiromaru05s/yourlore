import {
  passRewards,
  levelCap,
  rewardLevel,
  season,
  xpRates,
  maxPassXP,
  readyForXP,
  type QuestPeriod,
  type QuestGroup,
  type PassQuest,
  type SeasonState,
} from "../../client/src/shared/seasonPass";
import { rewardDay } from "../../client/src/shared/progression";
import type { Env } from "./env";

const firstDay = "2026-12-22";
const start = Date.parse(firstDay + "T00:00:00+09:00");
const prefix = "pass:" + season + ":";
const headers = { "Cache-Control": "private, no-store" };
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers });

// Keep the two original Orange grants and all earned quest XP intact.
// Only a server-issued entitlement unlocks the paid track. Sales are separate.
const premiumKey = "premium:" + season;
export const receipt = (i: number) =>
  prefix + (i >= levelCap ? "paid:" : "free:") + rewardLevel(i);
export const earnedOrangeSql = `(SELECT COALESCE(SUM(CASE key
  WHEN 'pass:library-01:3' THEN 10 WHEN 'pass:library-01:7' THEN 10
  ${passRewards.map((r, i) => (r && "orange" in r ? `WHEN '${receipt(i)}' THEN ${r.orange}` : "")).join(" ")}
  ELSE 0 END),0) FROM rewards WHERE user_id=u.id AND key GLOB 'pass:library-01*')`;
const bonusPrefix = "passxp:library-01:";
const rules: Record<QuestPeriod, Pick<PassQuest, "kind" | "xp" | "target">[]> =
  {
    daily: [
      { kind: "duels", target: 2, xp: 40 },
      { kind: "dailies", target: 2, xp: 30 },
      { kind: "days", target: 1, xp: 20 },
    ],
    weekly: [
      { kind: "days", target: 3, xp: 60 },
      { kind: "duels", target: 7, xp: 80 },
      { kind: "dailies", target: 5, xp: 50 },
    ],
  };
const paidRules: typeof rules = {
  daily: [
    { kind: "duels", target: 3, xp: 50 },
    { kind: "dailies", target: 1, xp: 20 },
    { kind: "days", target: 1, xp: 10 },
  ],
  weekly: [
    { kind: "days", target: 5, xp: 80 },
    { kind: "duels", target: 12, xp: 100 },
    { kind: "dailies", target: 8, xp: 70 },
  ],
};
const dayMs = 86400000;
const questKey = (
  period: QuestPeriod,
  date: string,
  kind: string,
  paid: boolean,
) => bonusPrefix + period + ":" + date + ":" + kind + (paid ? ":paid" : "");

export async function handleSeason(
  env: Env,
  req: Request,
  user: { id: string } | null,
) {
  if (!user) return reply({ error: "login required" }, 401);
  if (req.method !== "GET" && req.method !== "POST")
    return reply({ error: "method not allowed" }, 405);
  const { DB } = env,
    uid = user.id;
  const body =
    req.method === "POST"
      ? await req.json<{
          account?: string;
          season?: string;
          reward?: unknown;
          period?: unknown;
          start?: unknown;
          quest?: unknown;
          paid?: unknown;
        }>()
      : null;
  if (
    req.method === "POST" &&
    (body?.account !== uid || body.season !== season)
  )
    return reply({ error: "account or season changed" }, 409);
  const target = body?.reward,
    period = body?.period,
    quest = body?.quest;
  const claimingXP = period !== undefined;
  const both = body?.paid === "both" && quest === "all";
  const paid = body?.paid === true;
  if (claimingXP) {
    if (
      (period !== "daily" && period !== "weekly") ||
      target !== undefined ||
      (body?.paid !== undefined && !both && typeof body.paid !== "boolean") ||
      (quest !== "all" &&
        !(paid ? paidRules : rules)[period].some((r) => r.kind === quest))
    )
      return reply({ error: "invalid quest" }, 400);
  } else if (
    body &&
    (quest !== undefined ||
      body.paid !== undefined ||
      (target !== "all" && !passRewards.some((r, i) => r && i === target)))
  )
    return reply({ error: "invalid reward" }, 400);

  const now = Date.now(),
    today = rewardDay(now);
  const midnight = Date.parse(today + "T00:00:00+09:00");
  const monday = midnight - ((new Date(today).getUTCDay() + 6) % 7) * dayMs;
  const dates = { daily: today, weekly: rewardDay(monday) };
  if (claimingXP && body?.start !== dates[period])
    return reply({ error: "pass quest expired" }, 409);

  // Aggregate all three windows from the same server records. The first
  // week may start before launch; exclude pre-season activity in all windows.
  const activityQuery = (day: string) => {
    const since = Math.max(start, Date.parse(day + "T00:00:00+09:00"));
    return DB.prepare(
      `SELECT
    (SELECT count(*) FROM user_days WHERE user_id=? AND day BETWEEN ? AND ?) AS days,
    (SELECT count(*) FROM duel_reward_receipts WHERE user_id=? AND created_at BETWEEN ? AND ?) AS duels,
    (SELECT count(*) FROM rewards WHERE user_id=? AND key GLOB 'daily:*' AND created_at BETWEEN ? AND ?) AS dailies`,
    ).bind(
      uid,
      day < firstDay ? firstDay : day,
      today,
      uid,
      since,
      now,
      uid,
      since,
      now,
    );
  };
  const bonusQuery = DB.prepare(
    "SELECT key FROM rewards WHERE user_id=? AND key GLOB ?",
  ).bind(uid, bonusPrefix + "*");
  const [total, daily, weekly, bonuses, entitlement] = await DB.batch<
    Record<string, unknown>
  >([
    activityQuery(firstDay),
    activityQuery(today),
    activityQuery(dates.weekly),
    bonusQuery,
    DB.prepare("SELECT 1 FROM rewards WHERE user_id=? AND key=?").bind(
      uid,
      premiumKey,
    ),
  ]);
  const premium = entitlement.results.length > 0;
  if (
    !premium &&
    (both || paid || (typeof target === "number" && target >= levelCap))
  )
    return reply({ error: "reward locked" }, 403);
  const activity = total.results[0] as SeasonState["activity"];
  const counts = { daily: daily.results[0], weekly: weekly.results[0] };
  const base =
    activity.days * xpRates.days +
    activity.duels * xpRates.duels +
    activity.dailies * xpRates.dailies;
  const balance = (rows: Record<string, unknown>[]) => {
    const keys = new Set(rows.map((r) => String(r.key)));
    let xp = base;
    for (const key of keys) {
      const [period, , kind, lane] = key.slice(bonusPrefix.length).split(":");
      if (period === "daily" || period === "weekly")
        xp +=
          (lane === "paid" ? paidRules : rules)[period].find(
            (q) => q.kind === kind,
          )?.xp ?? 0;
    }
    const items = (period: QuestPeriod, paid: boolean) =>
      (paid ? paidRules : rules)[period].map((q) => ({
        ...q,
        progress: Math.min(q.target, Number(counts[period][q.kind])),
        claimed: keys.has(questKey(period, dates[period], q.kind, paid)),
      }));
    const group = (period: QuestPeriod): QuestGroup => ({
      start: dates[period],
      items: items(period, false),
      paidItems: items(period, true),
    });
    return {
      xp: Math.min(maxPassXP, xp),
      quests: { daily: group("daily"), weekly: group("weekly") },
    };
  };
  let { xp, quests } = balance(bonuses.results);
  const granted: number[] = [];
  let grantedXP = 0;
  if (claimingXP) {
    // Keep the lane on each receipt. One batch covers both tracks for pass holders.
    const items = (both ? [false, true] : [paid]).flatMap((lane) =>
      quests[period][lane ? "paidItems" : "items"]
        .filter(
          (q) =>
            (quest === "all" || quest === q.kind) && q.progress >= q.target,
        )
        .map((q) => ({ ...q, lane })),
    );
    if (!items.length) return reply({ error: "pass quest not ready" }, 409);
    const pending = items.filter(readyForXP);
    if (xp < maxPassXP && pending.length) {
      const results = await DB.batch<Record<string, unknown>>([
        ...pending.map((q) =>
          DB.prepare(
            "INSERT OR IGNORE INTO rewards(user_id,key,amount,created_at) VALUES(?,?,0,?)",
          ).bind(uid, questKey(period, dates[period], q.kind, q.lane), now),
        ),
        bonusQuery,
      ]);
      const fresh = balance(results[results.length - 1].results);
      const earned = pending.reduce(
        (sum, q, i) => sum + (results[i].meta.changes ? q.xp : 0),
        0,
      );
      grantedXP = Math.min(fresh.xp - xp, earned);
      ({ xp, quests } = fresh);
    }
  } else if (body) {
    const ids = passRewards
      .map((_, i) => i)
      .filter(
        (i) =>
          passRewards[i] &&
          (i < levelCap || premium) &&
          xp >= rewardLevel(i) * 100 &&
          (target === "all" || target === i),
      );
    if (!ids.length) return reply({ error: "reward locked" }, 409);
    // A full pass has 90 grants. Use one atomic batch of fixed size, including
    // the pending lookup, so concurrent claims never credit a receipt twice.
    const grants = JSON.stringify(
      Object.fromEntries(
        ids.map((i) => {
          const item = passRewards[i]!;
          return [receipt(i), "blue" in item ? item.blue : 0];
        }),
      ),
    );
    const pending = `FROM json_each(?) g WHERE NOT EXISTS
      (SELECT 1 FROM rewards r WHERE r.user_id=? AND r.key=g.key)`;
    const [fresh] = await DB.batch<{ key: string }>([
      DB.prepare(`SELECT g.key ${pending}`).bind(grants, uid),
      DB.prepare(
        `UPDATE users SET credits=credits+(SELECT COALESCE(SUM(g.value),0) ${pending}) WHERE id=?`,
      ).bind(grants, uid, uid),
      DB.prepare(
        `INSERT OR IGNORE INTO rewards(user_id,key,amount,created_at)
        SELECT ?,g.key,g.value,? FROM json_each(?) g`,
      ).bind(uid, now, grants),
    ]);
    const keys = new Set(fresh.results.map((r) => r.key));
    granted.push(...ids.filter((i) => keys.has(receipt(i))));
  }
  const row = await DB.prepare(
    `SELECT u.credits,${earnedOrangeSql} AS orange,
    (SELECT json_group_array(key) FROM rewards WHERE user_id=u.id AND key GLOB ?) AS receipts
    FROM users u WHERE u.id=?`,
  )
    .bind(prefix + "*", uid)
    .first<{ credits: number; orange: number; receipts: string }>();
  if (!row) return reply({ error: "account or season changed" }, 409);
  const receipts = new Set<string>(JSON.parse(row.receipts));
  const taken = passRewards
    .map((_, i) => i)
    .filter((i) => receipts.has(receipt(i)));
  return reply({
    xp,
    premium,
    quests,
    grantedXP,
    serverNow: now,
    resetsAt: midnight + dayMs,
    activity,
    taken,
    granted,
    credits: row.credits,
    orange: row.orange,
  } satisfies SeasonState);
}
