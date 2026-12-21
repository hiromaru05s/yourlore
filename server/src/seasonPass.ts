import {
  freeTrack,
  season,
  xpRates,
  type SeasonState,
} from "../../client/src/shared/seasonPass";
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
        }>()
      : null;
  if (
    req.method === "POST" &&
    (body?.account !== uid || body.season !== season)
  )
    return reply({ error: "account or season changed" }, 409);
  const target = body?.reward;
  if (body && target !== "all" && !freeTrack.some((_, i) => i === target))
    return reply({ error: "invalid reward" }, 400);

  // Only server records count. In particular, a client-authored expedition
  // save or a locally reported win can never mint currency.
  const activity = await DB.prepare(
    `SELECT
    (SELECT count(*) FROM user_days WHERE user_id=? AND day>=?) AS days,
    (SELECT count(*) FROM duel_reward_receipts WHERE user_id=? AND created_at>=?) AS duels,
    (SELECT count(*) FROM rewards WHERE user_id=? AND key GLOB 'daily:*' AND created_at>=?) AS dailies`,
  )
    .bind(uid, firstDay, uid, start, uid, start)
    .first<SeasonState["activity"]>();
  if (!activity) throw Error("Missing season progress");
  const xp = Math.min(
    100 * freeTrack.length,
    activity.days * xpRates.days +
      activity.duels * xpRates.duels +
      activity.dailies * xpRates.dailies,
  );
  const granted: number[] = [];
  if (body) {
    const ids = freeTrack
      .map((_, i) => i)
      .filter((i) => xp >= (i + 1) * 100 && (target === "all" || target === i));
    if (!ids.length) return reply({ error: "reward locked" }, 409);
    const now = Date.now();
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
    activity,
    taken,
    granted,
    credits: row.credits,
    orange: row.orange,
  } satisfies SeasonState);
}
