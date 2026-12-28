import {isFrameReward} from '../../client/src/shared/avatarFrames';
import {duelLook} from '../../client/src/shared/deckLook';
import {activeLook,hasLumi} from './decks';
import {isFreeSleeve} from '../../client/src/shared/freeSleeves';
import {isCardFrame} from '../../client/src/shared/cardFrames';
import {knownCardIds,rankedAnalysis,rankedProfile,readDeck,readPurchases} from './rankedProfile';
import {parseUsername} from '../../client/src/shared/username';
import {medalState} from './medals';
import {playableCards,constrainDeckStore} from '../../client/src/shared/collection';
import {deckStoreForUser} from '../../client/src/shared/cards';
import {cosmetic,ownedCosmetics,equipmentId,cosmeticAvailable} from '../../client/src/shared/cosmetics';
// ============================================================
// LORE server — social: profiles, friends, friendly challenges.
//   · Profile: display rename / preset avatar / equipped badge /
//     stats visibility + recent-match history.
//   · Badges are COMPUTED from real records (server-authoritative):
//     the client only picks which owned badge to equip.
//   · Challenges are polling-based (no new sockets): challenger
//     creates one, target accepts → a GameRoom is provisioned and
//     both sides join it exactly like a matchmade online game.
// ============================================================
import type { Env, SessionUser } from "./env";
import { corsHeaders } from "./auth";
import { getRating, tierWithGm, rankPosition } from "./rank";

const CHALLENGE_TTL_MS = 90_000;
const PRESENCE_ONLINE_MS = 70_000; // presence heartbeat is 30s — 70s covers 2 missed beats
const MAX_FRIENDS = 100;

// Owned cosmetics are account-wide; equipment is selected per deck.

function json(env: Env, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...corsHeaders(env) } });
}

// Legacy field name retained for account and friend compatibility; values are text medals.
export async function ownedBadges(env:Env,userId:string):Promise<string[]> {
 return (await medalState(env,userId)).entries.filter(m=>m.earnedAt!==null).map(m=>m.id);
}

import {isCardEffect} from '../../client/src/shared/cardEffects';
import {isProfileBackground,profileBackground} from '../../client/src/shared/profileAppearance';
interface ProfileRow { id: string; display: string; avatar: string | null; profile_background: string; badge: string | null; stats_public: number; wins: number; losses: number; created_at: number; credits: number; sleeve: string | null; sleeves: string | null; furniture: string | null; }

async function profileOf(env: Env, targetId: string, viewer: SessionUser | null): Promise<Response | Record<string, unknown> | null> {
  const u = await env.DB.prepare(`SELECT id, display, avatar, profile_background, badge, stats_public, wins, losses, created_at, credits, sleeve, sleeves, furniture FROM users WHERE id = ?`)
    .bind(targetId).first<ProfileRow>();
  if (!u) return null;
  const self = viewer?.id === u.id;
  const base = { id: u.id, display: u.display, avatar: u.avatar, background: profileBackground(u.profile_background), badge: u.badge, created_at: u.created_at, self };
  if (!self && !u.stats_public) return { ...base, private: true };

  const rating = await getRating(env, u.id).catch(() => null);
  const rank = rating ? await rankPosition(env,u.id,rating.season) : null;
  const recent=await profileMatches(env,u.id,self);
  return {
    ...base,
    stats_public: !!u.stats_public,
    wins: u.wins, losses: u.losses,
    tier: rating ? tierWithGm(rating.mmr,rank) : null,
    mmr: rating?.mmr ?? null,
    rank,
    ...(self && rating ? {season:rating.season,peak_mmr:rating.peak_mmr}:{}),
    recent,
    byMode: await byModeOf(env, u.id,self),
    ranked: await rankedProfile(env,u.id),
    ...(self ? {
      analysis: await rankedAnalysis(env,u.id),
      medals: await medalState(env, u.id, Date.now(), true),
      credits: u.credits,
      sleeve: equipmentId(u.sleeve,'sleeve'),
      sleeves: ownedCosmetics(u.sleeves).filter(id=>!id.startsWith("furniture:")&&!isCardEffect(id)&&!isCardFrame(id)&&!isFrameReward(id)),
      effects: ownedCosmetics(u.sleeves).filter(isCardEffect),
      avatarFrames: ownedCosmetics(u.sleeves).filter(isFrameReward),
      frames: ownedCosmetics(u.sleeves).filter(isCardFrame),
      furniture: u.furniture || "default",
      lumi: await hasLumi(env,u.id),
      furnitures: ownedCosmetics(u.sleeves).filter(id=>id.startsWith("furniture:")||id==="default"),
      h2h: await h2hOf(env, u.id),
    } : {}),
  };
}

interface HistoryQuery {
  mode:string;
  before?:{at:number;id:string};
  opponent:string;
  opponentId:string;
  result:string;
  purchase:string;
  starter:string;
}

// Conditions are fixed SQL fragments. Bind every user value and query only
// this player's side before applying the cursor, including for card searches.
function historyWindow(uid:string,q:HistoryQuery) {
  const args:(string|number)[]=[uid];
  const bind=(value:string|number)=>'?'+args.push(value);
  const where=['(player_a=?1 OR player_b=?1)',"mode IN ('ranked','online')",'ended_at IS NOT NULL'];
  if(q.mode!=='all')where.push('mode='+bind(q.mode));
  if(q.before)where.push(`(ended_at,id)<(${bind(q.before.at)},${bind(q.before.id)})`);
  if(q.opponentId)where.push(`(CASE WHEN m.player_a=?1 THEN m.player_b ELSE m.player_a END)=${bind(q.opponentId)}`);
  if(q.opponent)where.push(`EXISTS (SELECT 1 FROM users opponent
    WHERE opponent.id=CASE WHEN m.player_a=?1 THEN m.player_b ELSE m.player_a END
    AND instr(lower(opponent.display),lower(${bind(q.opponent)}))>0)`);
  if(q.result==='win')where.push('winner=?1');
  if(q.result==='loss')where.push('winner!=?1');
  if(q.result==='draw')where.push('winner IS NULL');
  if(q.purchase){
    const buys='(CASE WHEN player_a=?1 THEN buys_a ELSE buys_b END)';
    where.push(`EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(${buys}) THEN ${buys} END)
      WHERE key=${bind(q.purchase)} AND type='integer' AND value>0)`);
  }
  if(q.starter)where.push(`EXISTS (SELECT 1 FROM ranked_match_decks d,
    json_each(CASE WHEN json_valid(d.cards) THEN d.cards END) c
    WHERE d.match_id=m.id AND d.user_id=?1 AND c.value=${bind(q.starter)}
      AND CASE WHEN json_valid(d.cards) THEN json_array_length(d.cards)=8 AND NOT EXISTS (
        SELECT 1 FROM json_each(d.cards) WHERE type!='text' OR value NOT IN (SELECT value FROM json_each(${bind(knownCardIds)}))
      ) ELSE 0 END)`);
  return {source:`SELECT id FROM matches m WHERE ${where.join(' AND ')} ORDER BY ended_at DESC,id DESC LIMIT 21`,args};
}

async function profileMatches(env:Env,uid:string,self:boolean,query?:HistoryQuery) {
  const {source,args}=query?historyWindow(uid,query):{
    args:[uid],source:`SELECT id FROM (
       SELECT id, ROW_NUMBER() OVER (PARTITION BY mode ORDER BY ended_at DESC, id DESC) AS position
       FROM matches WHERE (player_a = ?1 OR player_b = ?1) AND ended_at IS NOT NULL AND mode IN ('ranked','online','bot')
     ) WHERE position<=40`
  };
  const matches = await env.DB.prepare(
    `SELECT m.id,m.player_a, m.player_b, m.winner, m.mode, m.turns, m.created_at, m.ended_at,
            ua.display AS da, ub.display AS db
            ${self ? `, CASE WHEN m.player_a=?1 THEN m.buys_a ELSE m.buys_b END AS buys,
              d.cards, r.season, CASE WHEN r.a_id=?1 THEN r.a_before ELSE r.b_before END AS prior,
              CASE WHEN r.a_id=?1 THEN r.a_after ELSE r.b_after END AS rating` : ''}
     FROM (${source}) recent JOIN matches m ON m.id=recent.id
     LEFT JOIN users ua ON ua.id=m.player_a LEFT JOIN users ub ON ub.id=m.player_b
     ${self ? `LEFT JOIN ranked_results r ON m.mode='ranked' AND r.match_id=m.id AND r.applied=1 AND ?1 IN (r.a_id,r.b_id)
       LEFT JOIN ranked_match_decks d ON m.mode='ranked' AND d.match_id=m.id AND d.user_id=?1` : ''}
     ORDER BY m.ended_at DESC, m.id DESC`
  ).bind(...args).all<{id:string;player_a:string;player_b:string;winner:string|null;mode:string;turns:number|null;
    created_at:number;ended_at:number;da:string|null;db:string|null;buys:string|null;cards:string|null;
    season:string|null;prior:number|null;rating:number|null}>();
  return (matches.results ?? []).map((m) => ({
    mode: m.mode,
    result: m.winner == null ? "draw" : m.winner === uid ? "win" : "loss",
    opp: m.player_a === uid ? (m.player_b === "bot" ? "BOT" : m.db ?? "?") : (m.player_a === "bot" ? "BOT" : m.da ?? "?"),
    turns: m.turns,
    at: m.created_at,
    ...(self && m.mode!=='bot' ? {
      matchId:m.id,endedAt:m.ended_at, purchases:readPurchases(m.buys),
      ...(m.mode==='ranked'?{deck:readDeck(m.cards)}:{}),
      ...(m.season?{rating:{season:m.season,before:m.prior,after:m.rating}}:{}),
    } : {}),
  }));
}

type ModeStats = { w: number; l: number; draws?: number; simulated?: boolean };

/** Per-mode W/L aggregates (after profile privacy check) for the profile record filter. */
async function byModeOf(env: Env, uid: string,self:boolean): Promise<Record<"ranked" | "online" | "bot", ModeStats>> {
  const out:Record<"ranked"|"online"|"bot",ModeStats> = { ranked: { w: 0, l: 0 }, online: { w: 0, l: 0 }, bot: { w: 0, l: 0 } };
  try {
    const rows = await env.DB.prepare(
      `SELECT mode, MAX(id GLOB 'demo-*') AS simulated,
              SUM(CASE WHEN winner = ?1 THEN 1 ELSE 0 END) AS w,
              SUM(CASE WHEN winner IS NOT NULL AND winner != ?1 THEN 1 ELSE 0 END) AS l, SUM(winner IS NULL) AS draws
       FROM matches
       WHERE (player_a = ?1 OR player_b = ?1) AND ended_at IS NOT NULL AND mode IN ('ranked','online','bot')
       GROUP BY mode`
    ).bind(uid).all<{ mode: string; w: number; l: number; draws:number; simulated:number }>();
    for (const r of rows.results ?? []) {
      if (r.mode !== "ranked" && r.mode !== "online" && r.mode !== "bot") continue;
      const k = r.mode;
      out[k] = { w: r.w ?? 0, l: r.l ?? 0, ...(self?{draws:r.draws}:{}), ...(r.simulated ? {simulated:true} : {}) };
    }
  } catch { /* best effort */ }
  return out;
}

/** Head-to-head vs opponents faced 2+ times (self only; PvP modes only, bot excluded). */
async function h2hOf(env: Env, uid: string): Promise<{ oppId: string; oppName: string; wins: number; losses: number; games: number }[]> {
  try {
    const rows = await env.DB.prepare(
      `SELECT t.opp AS oppId, u.display AS oppName,
              SUM(t.win) AS wins, SUM(t.loss) AS losses, COUNT(*) AS games
       FROM (
         SELECT CASE WHEN m.player_a = ?1 THEN m.player_b ELSE m.player_a END AS opp,
                CASE WHEN m.winner = ?1 THEN 1 ELSE 0 END AS win,
                CASE WHEN m.winner IS NOT NULL AND m.winner != ?1 THEN 1 ELSE 0 END AS loss
         FROM matches m
         WHERE (m.player_a = ?1 OR m.player_b = ?1) AND m.ended_at IS NOT NULL AND m.mode IN ('online','ranked')
       ) t
       LEFT JOIN users u ON u.id = t.opp
       GROUP BY t.opp
       HAVING COUNT(*) >= 2
       ORDER BY games DESC, wins DESC LIMIT 40`
    ).bind(uid).all<{ oppId: string; oppName: string | null; wins: number; losses: number; games: number }>();
    return (rows.results ?? []).map((r) => ({ oppId: r.oppId, oppName: r.oppName ?? "?", wins: r.wins ?? 0, losses: r.losses ?? 0, games: r.games ?? 0 }));
  } catch { return []; }
}

// ---- route handler: /social/* ----
export async function handleSocial(env: Env, req: Request, path: string, user: SessionUser | null): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders(env) });
  if (!user) return json(env, { error: "로그인이 필요합니다." }, 401);
  const now = Date.now();

  if (path === "/social/history" && req.method === "GET") {
    const query=new URL(req.url).searchParams;
    const mode=query.get('mode'),id=query.get('before'),at=Number(query.get('at'));
    const opponentId=query.get('opponentId')??'';
    const opponent=(query.get('opponent')??'').trim(),result=query.get('result')??'';
    const purchase=query.get('purchase')??'',starter=query.get('starter')??'';
    const first=!query.has('before')&&!query.has('at')&&!!(opponentId||opponent||result||purchase||starter);
    if(!mode||!['all','ranked','online'].includes(mode)||opponent.length>64||opponentId.length>256||(opponentId&&opponent)||
      !['','win','loss','draw'].includes(result)||purchase.length>80||starter.length>80||
      (starter&&purchase)||((starter||purchase)&&mode!=='ranked')||
      (!first&&(!id||id.length>256||!query.get('at')||!Number.isSafeInteger(at))))
      return json(env,{error:'Invalid history cursor'},400);
    const rows=await profileMatches(env,user.id,true,{mode,opponent,opponentId,result,purchase,starter,before:id?{id,at}:undefined});
    return json(env,{recent:rows.slice(0,20),hasMore:rows.length>20});
  }

  // ---- profile ----
  if (path === "/social/profile" && req.method === "GET") {
    const id = new URL(req.url).searchParams.get("id") || user.id;
    const p = await profileOf(env, id, user);
    if (!p) return json(env, { error: "not found" }, 404);
    return json(env, { profile: p });
  }

  if (path === "/social/me" && req.method === "POST") {
    const body = (await req.json().catch(() => ({}))) as { display?: string; avatar?: string; background?: string; badge?: string; stats_public?: boolean; sleeve?: string; furniture?: string };
    const sets: string[] = [];
    const args: unknown[] = [];
    if (typeof body.display === "string") {
      const d = parseUsername(body.display);
      if (!d) return json(env, { error: "invalid username" }, 400);
      sets.push("username_set = 1");
      sets.push("display = ?"); args.push(d);
    }
    if (typeof body.avatar === "string") {
      if (!/^[A-Za-z0-9_]{0,32}$/.test(body.avatar)) return json(env, { error: "잘못된 아바타" }, 400);
      sets.push("avatar = ?"); args.push(body.avatar || null);
    }
    if (body.background !== undefined) {
      if (!isProfileBackground(body.background)) return json(env, { error: "Invalid background" }, 400);
      sets.push("profile_background = ?"); args.push(body.background);
    }
    if (typeof body.badge === "string") {
      if (body.badge) {
        const owned = await ownedBadges(env, user.id);
        if (!owned.includes(body.badge)) return json(env, { error: "未獲得の勲章は装着できません。" }, 400);
      }
      sets.push("badge = ?"); args.push(body.badge || null);
    }
    if (typeof body.stats_public === "boolean") { sets.push("stats_public = ?"); args.push(body.stats_public ? 1 : 0); }
    for(const kind of ['sleeve','furniture'] as const){
      const id=body[kind];if(typeof id!=='string')continue;
      if(kind==='sleeve'&&!isFreeSleeve(id))return json(env,{error:'このスリーブは現在利用できません'},400);
      const row=await env.DB.prepare('SELECT sleeves FROM users WHERE id = ?').bind(user.id).first<{sleeves:string|null}>();
      if(id!=='default'&&!(kind==='sleeve'&&isFreeSleeve(id))&&(!ownedCosmetics(row?.sleeves).includes(id)||cosmetic(id)?.kind!==kind))return json(env,{error:'未所持の商品です'},400);
      sets.push(`${kind} = ?`);args.push(id==='default'?null:id);
    }
    if (!sets.length) return json(env, { error: "no changes" }, 400);
    await env.DB.prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`).bind(...args, user.id).run();
    const u = await env.DB.prepare(`SELECT display, username_set, avatar, profile_background, badge, stats_public, sleeve, furniture FROM users WHERE id = ?`).bind(user.id)
      .first<{ display: string; username_set: number; avatar: string | null; profile_background: string; badge: string | null; stats_public: number; sleeve: string | null; furniture: string | null }>();
    return json(env, { ok: true, display: u?.display, needsUsername: u?.username_set !== 1, avatar: u?.avatar, background: profileBackground(u?.profile_background), badge: u?.badge, stats_public: !!u?.stats_public, sleeve: equipmentId(u?.sleeve,'sleeve'), furniture:u?.furniture||"default" });
  }

  // Permanent purchases debit and grant in one statement. Retrying an owned item never charges again.
  if ((path === '/social/buy-sleeve'||path==='/social/buy-cosmetic') && req.method === 'POST') {
    const body=await req.json().catch(()=>({})) as {id?:string};const item=cosmetic(body.id||'');
    if(!item||!cosmeticAvailable(item)||!Number.isSafeInteger(item.price)||item.price<0||('gachaOnly' in item&&item.gachaOnly))return json(env,{error:'販売中の商品ではありません'},400);
    await env.DB.prepare(`UPDATE users SET credits = credits - ?3, sleeves = json_insert(CASE WHEN json_valid(sleeves) AND json_type(sleeves) = 'array' THEN sleeves ELSE '[]' END, '$[#]', ?1) WHERE id = ?2 AND credits >= ?3 AND NOT EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(sleeves) AND json_type(sleeves) = 'array' THEN sleeves ELSE '[]' END) WHERE value = ?1)`).bind(item.id,user.id,item.price).run();
    const row=await env.DB.prepare('SELECT credits,sleeves FROM users WHERE id = ?').bind(user.id).first<{credits:number;sleeves:string|null}>();
    const ids=ownedCosmetics(row?.sleeves);if(!ids.includes(item.id))return json(env,{error:'not enough shards'},400);return json(env,{ok:true,credits:row?.credits??0,sleeves:ids.filter(id=>!id.startsWith('furniture:')&&!isCardEffect(id)&&!isCardFrame(id)&&!isFrameReward(id)),furnitures:ids.filter(id=>id==='default'||id.startsWith('furniture:')),frames:ids.filter(isCardFrame)});
  }

  // ---- friends ----
  if (path === "/social/friends" && req.method === "GET") {
    const fr = await env.DB.prepare(
      `SELECT f.user_a, f.user_b, f.status, u.id AS fid, u.display, u.avatar, u.badge,
              p.state AS pstate, p.ts AS pts
       FROM friends f
       JOIN users u ON u.id = CASE WHEN f.user_a = ?1 THEN f.user_b ELSE f.user_a END
       LEFT JOIN presence p ON p.user_id = u.id
       WHERE f.user_a = ?1 OR f.user_b = ?1`
    ).bind(user.id).all<{ user_a: string; user_b: string; status: string; fid: string; display: string; avatar: string | null; badge: string | null; pstate: string | null; pts: number | null }>();
    const friends: unknown[] = [], incoming: unknown[] = [], outgoing: unknown[] = [];
    for (const r of fr.results ?? []) {
      const item = {
        id: r.fid, display: r.display, avatar: r.avatar, badge: r.badge,
        online: r.pts != null && now - r.pts < PRESENCE_ONLINE_MS,
        state: r.pts != null && now - r.pts < PRESENCE_ONLINE_MS ? r.pstate : null,
      };
      if (r.status === "accepted") friends.push(item);
      else if (r.user_b === user.id) incoming.push(item);
      else outgoing.push(item);
    }
    // 나에게 온 대전 신청 (유효 시간 내)
    const ch = await env.DB.prepare(
      `SELECT c.id, c.challenger, c.created_at, u.display FROM challenges c JOIN users u ON u.id = c.challenger
       WHERE c.target = ? AND c.status IN ('pending','provisioning') AND c.created_at > ?`
    ).bind(user.id, now - CHALLENGE_TTL_MS).all<{ id: string; challenger: string; created_at: number; display: string }>();
    return json(env, { friends, incoming, outgoing, challenges: (ch.results ?? []).map((c) => ({ id: c.id, from: c.display, fromId: c.challenger, at: c.created_at })) });
  }

  if (path === "/social/friends/request" && req.method === "POST") {
    const body = (await req.json().catch(() => ({}))) as { q?: string };
    const q = (body.q || "").trim();
    if (!q) return json(env, { error: "이름 또는 이메일을 입력하세요." }, 400);
    const rows = await env.DB.prepare(`SELECT id, display FROM users WHERE display = ?1 OR email = LOWER(?1) LIMIT 2`)
      .bind(q).all<{ id: string; display: string }>();
    const list = (rows.results ?? []).filter((r) => r.id !== user.id);
    if (!list.length) return json(env, { error: "해당 유저를 찾을 수 없습니다." }, 404);
    if (list.length > 1) return json(env, { error: "동명 유저가 여럿입니다 — 이메일로 시도해주세요." }, 409);
    const target = list[0];
    const exist = await env.DB.prepare(
      `SELECT status FROM friends WHERE (user_a = ?1 AND user_b = ?2) OR (user_a = ?2 AND user_b = ?1)`
    ).bind(user.id, target.id).first<{ status: string }>();
    if (exist) return json(env, { error: exist.status === "accepted" ? "이미 친구입니다." : "이미 요청이 진행 중입니다." }, 409);
    const cnt = await env.DB.prepare(`SELECT COUNT(*) AS n FROM friends WHERE (user_a = ?1 OR user_b = ?1) AND status = 'accepted'`)
      .bind(user.id).first<{ n: number }>();
    if ((cnt?.n ?? 0) >= MAX_FRIENDS) return json(env, { error: "친구는 최대 100명까지입니다." }, 400);
    const inserted = await env.DB.prepare(`INSERT OR IGNORE INTO friends (user_a, user_b, status, created_at)
      SELECT ?1,?2,'pending',?3 WHERE NOT EXISTS
      (SELECT 1 FROM friends WHERE (user_a=?1 AND user_b=?2) OR (user_a=?2 AND user_b=?1))`)
      .bind(user.id, target.id, now).run();
    if (!inserted.meta.changes) return json(env, { error: "이미 요청이 진행 중입니다." }, 409);
    return json(env, { ok: true, display: target.display });
  }

  if (path === "/social/friends/respond" && req.method === "POST") {
    const body = (await req.json().catch(() => ({}))) as { user_id?: string; accept?: boolean };
    if (!body.user_id) return json(env, { error: "bad request" }, 400);
    if (body.accept) {
      const accepted = await env.DB.prepare(`UPDATE friends SET status='accepted' WHERE user_a=?1 AND user_b=?2 AND status='pending'
        AND (SELECT COUNT(*) FROM friends WHERE (user_a=?1 OR user_b=?1) AND status='accepted') < ?3
        AND (SELECT COUNT(*) FROM friends WHERE (user_a=?2 OR user_b=?2) AND status='accepted') < ?3`)
        .bind(body.user_id,user.id,MAX_FRIENDS).run();
      if (!accepted.meta.changes) {
        const pending = await env.DB.prepare(`SELECT 1 FROM friends WHERE user_a=? AND user_b=? AND status='pending'`).bind(body.user_id,user.id).first();
        if (pending) return json(env,{error:'친구는 최대 100명까지입니다.'},400);
      }
    } else {
      await env.DB.prepare(`DELETE FROM friends WHERE user_a = ? AND user_b = ? AND status = 'pending'`)
        .bind(body.user_id, user.id).run();
    }
    return json(env, { ok: true });
  }

  if (path === "/social/friends/remove" && req.method === "POST") {
    const body = (await req.json().catch(() => ({}))) as { user_id?: string };
    if (!body.user_id) return json(env, { error: "bad request" }, 400);
    await env.DB.prepare(`DELETE FROM friends WHERE (user_a = ?1 AND user_b = ?2) OR (user_a = ?2 AND user_b = ?1)`)
      .bind(user.id, body.user_id).run();
    return json(env, { ok: true });
  }

  // Match the public tag shown in the account header, never an email or a
  // partial name. A short tag is usable only if it identifies one online player.
  async function findRival(raw:unknown) {
    if(typeof raw!=='string'||raw.length>80)return [];
    const query=raw.trim().replace(/＃/g,'#');
    const tag=/^(?:(.{1,24})?#)?([a-f0-9]{4})$/i.exec(query);
    const full=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(query);
    if(!tag&&!full)return [];
    const rows=await env.DB.prepare(`SELECT u.id,u.display,u.avatar,p.state FROM presence p
      JOIN users u ON u.id=p.user_id WHERE p.ts>?1 AND u.id<>?2 AND
      ${full?'u.id=?3':"substr(u.id,-4)=?3 AND (?4='' OR u.display=?4)"} LIMIT 2`)
      .bind(now-PRESENCE_ONLINE_MS,user!.id,...(tag?[tag[2].toLowerCase(),tag[1]??'']:[query.toLowerCase()]))
      .all<{id:string;display:string;avatar:string|null;state:string}>();
    return rows.results;
  }
  if(path==='/social/challenge/lookup'&&req.method==='POST'){
    const body=await req.json().catch(()=>null) as {query?:unknown}|null;
    const matches=await findRival(body?.query);
    return json(env,{ambiguous:matches.length>1,player:matches.length===1?
      {...matches[0],badge:null,online:true}:null});
  }

  // ---- friendly challenges ----
  if (path === "/social/challenge" && req.method === "POST") {
    const body = (await req.json().catch(() => null)) as {user_id?:string;query?:string}|null;
    if (!body?.user_id || typeof body.user_id!=='string' || body.user_id===user.id) return json(env, { error: "bad request" }, 400);
    const isFriend = await env.DB.prepare(
      `SELECT 1 AS x FROM friends WHERE ((user_a = ?1 AND user_b = ?2) OR (user_a = ?2 AND user_b = ?1)) AND status = 'accepted'`
    ).bind(user.id, body.user_id).first();
    if (!isFriend) {
      const matches=await findRival(body.query);
      if(matches.length!==1 || matches[0].id!==body.user_id || matches[0].state!=='menu')
        return json(env,{error:'player unavailable'},403);
      // Limit repeated unsolicited requests without changing friend invitations.
      const recent=await env.DB.prepare(`SELECT 1 FROM challenges WHERE challenger=?1 AND
        (created_at>?2 OR (target=?3 AND created_at>?4)) LIMIT 1`)
        .bind(user.id,now-5000,body.user_id,now-CHALLENGE_TTL_MS).first();
      if(recent)return json(env,{error:'please wait before inviting again'},429);
    }
    // Replace the outgoing request atomically. Separate awaits let two tabs
    // cancel first, then both insert a live request; failed inserts also lost
    // the previous request. D1 batch serializes and rolls back the whole change.
    const id = crypto.randomUUID();
    await env.DB.batch([
      env.DB.prepare(`UPDATE challenges SET status = 'cancelled' WHERE challenger = ? AND status IN ('pending','provisioning')`).bind(user.id),
      env.DB.prepare(`INSERT INTO challenges (id, challenger, target, status, created_at) VALUES (?,?,?,?,?)`)
        .bind(id, user.id, body.user_id, "pending", now),
    ]);
    return json(env, { id });
  }

  if (path === "/social/challenge/cancel" && req.method === "POST") {
    const body = (await req.json().catch(() => ({}))) as { id?: string };
    await env.DB.prepare(`UPDATE challenges SET status = 'cancelled' WHERE id = ? AND challenger = ? AND status IN ('pending','provisioning')`)
      .bind(body.id || "", user.id).run();
    return json(env, { ok: true });
  }

  if (path === "/social/challenge/respond" && req.method === "POST") {
    const body = (await req.json().catch(() => ({}))) as { id?: string; accept?: boolean };
    const ch = await env.DB.prepare(`SELECT id, challenger, target, room_id, status, created_at FROM challenges WHERE id = ?`)
      .bind(body.id || "").first<{ id: string; challenger: string; target: string; room_id: string|null; status: string; created_at: number }>();
    if (!ch || ch.target !== user.id) return json(env, { error: "not found" }, 404);
    if(ch.status==='accepted'&&ch.room_id){
      const opp=await env.DB.prepare('SELECT display FROM users WHERE id = ?').bind(ch.challenger).first<{display:string}>();
      return json(env,{ok:true,roomId:ch.room_id,you:1,oppName:opp?.display??'?'});
    }
    if (!['pending','provisioning'].includes(ch.status) || now - ch.created_at > CHALLENGE_TTL_MS) return json(env, { error: "이미 만료된 신청입니다." }, 410);
    if (!body.accept) {
      await env.DB.prepare(`UPDATE challenges SET status = 'declined' WHERE id = ? AND status IN ('pending','provisioning')`).bind(ch.id).run();
      return json(env, { ok: true });
    }
    const challenger = await env.DB.prepare(`SELECT id, display, sleeve, furniture, deck, decks, starter_cards, sleeves FROM users WHERE id = ?`).bind(ch.challenger).first<{ id: string; display: string; sleeve: string | null; furniture:string|null; deck: string | null; decks:string|null;starter_cards:string|null;sleeves:string|null }>();
    if (!challenger) return json(env, { error: "not found" }, 404);
    let presets:unknown=null;try{presets=JSON.parse(challenger.decks||'null');}catch{}
    const challengerStore=constrainDeckStore(deckStoreForUser({decks:presets,deck:challenger.deck?.split(','),sleeve:challenger.sleeve,furniture:challenger.furniture}),playableCards(challenger.starter_cards));
    const equipped=challengerStore.list[challengerStore.sel];
    // provision a GameRoom exactly like the matchmaker does (친선전 → ranked=false)
    const roomId = 'friendly-'+ch.id;
    const claim=await env.DB.prepare("UPDATE challenges SET status='provisioning',room_id=? WHERE id=? AND status IN ('pending','provisioning')").bind(roomId,ch.id).run();
    if(!claim.meta.changes)return json(env,{error:'challenge changed; retry' },409);
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 0;
    const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(roomId));
    const setup = await stub.fetch("https://do/setup", {
      method: "POST",
      body: JSON.stringify({ players: [{ id: challenger.id, name: challenger.display, sleeve: equipped.sleeve, furniture:equipped.furniture, look:duelLook(equipped), effect:ownedCosmetics(challenger.sleeves).includes(equipped.effect??'default')?equipped.effect:'default', frame:ownedCosmetics(challenger.sleeves).includes(equipped.frame??'default')?equipped.frame:'default', deck: equipped.cards.join(",") }, { id: user.id, name: user.display, sleeve: user.sleeve, furniture:user.furniture, look:activeLook(user), effect:user.effect, frame:user.frame, deck: (user.deck ?? []).join(",") || null }], seed, ranked: false }),
    }).catch(()=>null);
    // Keep the deterministic provisioning reservation visible/retryable. A
    // timeout may have created the room; a retry recovers its existing 409.
    if(!setup||(!setup.ok&&setup.status!==409))return json(env,{error:'room setup failed; retry'},503);
    const accepted=await env.DB.prepare(`UPDATE challenges SET status = 'accepted', room_id = ? WHERE id = ? AND status='provisioning'`).bind(roomId, ch.id).run();
    if(!accepted.meta.changes){
      const latest=await env.DB.prepare('SELECT status,room_id FROM challenges WHERE id=?').bind(ch.id).first<{status:string;room_id:string|null}>();
      if(latest?.status!=='accepted'||latest.room_id!==roomId)return json(env,{error:'challenge changed; retry'},409);
    }
    return json(env, { ok: true, roomId, you: 1, oppName: challenger.display });
  }

  // challenger polls until the target answers (or the TTL runs out)
  if (path === "/social/challenge/poll" && req.method === "GET") {
    const id = new URL(req.url).searchParams.get("id") || "";
    const ch = await env.DB.prepare(`SELECT id, challenger, target, room_id, status, created_at FROM challenges WHERE id = ?`)
      .bind(id).first<{ id: string; challenger: string; target: string; room_id: string | null; status: string; created_at: number }>();
    if (!ch || ch.challenger !== user.id) return json(env, { error: "not found" }, 404);
    const expired = ["pending","provisioning"].includes(ch.status) && now - ch.created_at > CHALLENGE_TTL_MS;
    if (ch.status === "accepted" && ch.room_id) {
      const opp = await env.DB.prepare(`SELECT display FROM users WHERE id = ?`).bind(ch.target).first<{ display: string }>();
      return json(env, { status: "accepted", roomId: ch.room_id, you: 0, oppName: opp?.display ?? "?" });
    }
    return json(env, { status: expired ? "expired" : ch.status });
  }

  return json(env, { error: "not found" }, 404);
}
