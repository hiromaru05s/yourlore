import {
  freeTrack,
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

// Orange is earn-only. Keep those receipts at zero blue and count each immutable
// grant once in the shared wallet. No paid balance or spend endpoint exists.
export const earnedOrangeSql = `(SELECT COALESCE(SUM(CASE key ${freeTrack
  .map((r, i) => ("orange" in r ? `WHEN '${prefix}${i}' THEN ${r.orange}` : ""))
  .join(" ")} ELSE 0 END),0)
  FROM rewards WHERE user_id=u.id AND key GLOB '${prefix}*')`;

// Published bonus amounts are fixed for this season. Receipts use a separate
// namespace and zero credits, so they never appear as currency or level rewards.
const bonusPrefix = "passxp:" + season + ":";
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
const dayMs = 86400000;
const questKey = (period: QuestPeriod, date: string, kind: string) =>
  bonusPrefix + period + ":" + date + ":" + kind;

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
  if (claimingXP) {
    if (
      (period !== "daily" && period !== "weekly") ||
      target !== undefined ||
      (quest !== "all" && !rules[period].some((r) => r.kind === quest))
    )
      return reply({ error: "invalid quest" }, 400);
  } else if (
    body &&
    (quest !== undefined ||
      (target !== "all" && !freeTrack.some((_, i) => i === target)))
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
  const [total, daily, weekly, bonuses] = await DB.batch<
    Record<string, unknown>
  >([
    activityQuery(firstDay),
    activityQuery(today),
    activityQuery(dates.weekly),
    bonusQuery,
  ]);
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
      const [period, , kind] = key.slice(bonusPrefix.length).split(":");
      if (period === "daily" || period === "weekly")
        xp += rules[period].find((q) => q.kind === kind)?.xp ?? 0;
    }
    const group = (period: QuestPeriod): QuestGroup => ({
      start: dates[period],
      items: rules[period].map((q) => ({
        ...q,
        progress: Math.min(q.target, Number(counts[period][q.kind])),
        claimed: keys.has(questKey(period, dates[period], q.kind)),
      })),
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
    const items = quests[period].items.filter(
      (q) => (quest === "all" || quest === q.kind) && q.progress >= q.target,
    );
    if (!items.length) return reply({ error: "pass quest not ready" }, 409);
    const pending = items.filter(readyForXP);
    if (xp < maxPassXP && pending.length) {
      const results = await DB.batch<Record<string, unknown>>([
        ...pending.map((q) =>
          DB.prepare(
            "INSERT OR IGNORE INTO rewards(user_id,key,amount,created_at) VALUES(?,?,0,?)",
          ).bind(uid, questKey(period, dates[period], q.kind), now),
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
    const ids = freeTrack
      .map((_, i) => i)
      .filter((i) => xp >= (i + 1) * 100 && (target === "all" || target === i));
    if (!ids.length) return reply({ error: "reward locked" }, 409);
    // D1 executes the batch atomically. The account + reward primary key
    // gates the matching credit update even across simultaneous tabs.
    const statements = ids.flatMap((i) => {
      const item = freeTrack[i],
        blue = "blue" in item ? item.blue : 0;
      return [
        DB.prepare(
          "INSERT OR IGNORE INTO rewards(user_id,key,amount,created_at) VALUES(?,?,?,?)",
        ).bind(uid, prefix + i, blue, now),
        DB.prepare(
          "UPDATE users SET credits=credits+? WHERE id=? AND changes()=1 AND ?>0",
        ).bind(blue, uid, blue),
      ];
    });
    const results = await DB.batch(statements);
    ids.forEach((i, n) => {
      if (results[2 * n].meta.changes === 1) granted.push(i);
    });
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
  const taken = freeTrack
    .map((_, i) => i)
    .filter((i) => receipts.has(prefix + i));
  return reply({
    xp,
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
