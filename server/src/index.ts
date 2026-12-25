import {deckStoreForUser} from '../../client/src/shared/cards';
import { BOT_FIRST_CLEAR_EXP } from '../../client/src/shared/progression';
// ============================================================
// LORE server — Worker entry. Routes auth (/api/*) and WebSocket
// traffic (/ws/queue, /ws/room/:id) to the Durable Objects,
// attaching the authenticated user's identity.
// ============================================================
import {handleExpeditionSave, EXPEDITION_SAVE_PATH} from './expedition';
import {guardRequest} from "./requestGuard";
import type { Env } from "./env";
import { corsHeaders, getUser, getSessionIdentity, handleAuth } from "./auth";
import {handleOnboarding} from './onboarding';
import {handleSeason} from './seasonPass';
import {handleEmotes} from './emotes';
import {handleCollection} from "./collection";
import {activeLook,saveUserDecks} from "./decks";
import { getRating, handleRank } from "./rank";
import { handleGoogleOAuth } from "./oauth";
import { handleInvite } from "./invite";
import { handleAdmin } from "./admin";
import { handleGifts } from './gifts';
import { handleRewards } from "./rewards";
import { handleSocial } from "./social";
import { Matchmaker } from "./matchmaker";
import { GameRoom } from "./gameRoom";

export { Matchmaker, GameRoom };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    // Block auth callbacks, new accounts and room upgrades before any database
    // access while the operator retires old rooms and clears user records.
    if(env.USER_DATA_RESET==='1'&&/^\/(api|ws)(\/|$)/.test(path)){
      return Response.json({error:'maintenance',maintenance:true},{status:503,headers:{'Cache-Control':'no-store','Retry-After':'60'}});
    }
    const guarded = await guardRequest(req,env);
    if (guarded instanceof Response) return guarded;
    req=guarded;
    const onAdminHost = url.hostname.startsWith("admin."); // isolated admin origin

    // Admin API is ONLY reachable on the admin origin. On the game origin it
    // does not exist (404) — so a game-site XSS can't even call it, and the
    // admin session cookie (host-only to admin.*) is never sent to the game host.
    if (path.startsWith("/api/admin/") && !onAdminHost) {
      return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { "Content-Type": "application/json" } });
    }

    if (path === EXPEDITION_SAVE_PATH) return handleExpeditionSave(env, req, await getSessionIdentity(env,req));

    // ---- geo (for default language) ----
    if (path === "/api/geo") {
      const country = req.headers.get("CF-IPCountry") || "";
      return new Response(JSON.stringify({ country }), { headers: { "Content-Type": "application/json", ...corsHeaders(env) } });
    }
    // ---- Google OAuth ----
    if (path === "/api/auth/google" || path === "/api/auth/google/callback") {
      return handleGoogleOAuth(env, req, path.slice(4)); // strip "/api"
    }
    // ---- ranked ladder REST ----
    if (path.startsWith("/api/rank/")) {
      const user = await getUser(env, req);
      return handleRank(env, req, path.slice(4), user); // strip "/api"
    }
    if(path==='/api/onboarding'||path.startsWith('/api/onboarding/'))return handleOnboarding(env,req,path,await getUser(env,req));
    if(path==='/api/collection/emotes')return handleEmotes(env,req,await getSessionIdentity(env,req));
    if(path === "/api/collection/season")return handleSeason(env,req,await getSessionIdentity(env,req));
    if(path === "/api/collection" || path.startsWith("/api/collection/")) return handleCollection(env,req,path,await getUser(env,req));
    if (path === '/api/gifts' || path.startsWith('/api/gifts/')) return handleGifts(env,req,path.slice(4));
    // ---- credit rewards ----
    if (path.startsWith("/api/rewards/")) {
      return handleRewards(env, req, path.slice(4)); // strip "/api"
    }
    // ---- invite campaign ----
    if (path.startsWith("/api/invite/")) {
      const user = await getUser(env, req);
      return handleInvite(env, req, path.slice(4), user);
    }
    // ---- social: profile / friends / challenges ----
    if (path.startsWith("/api/social/")) {
      const user = await getUser(env, req);
      return handleSocial(env, req, path.slice(4), user);
    }
    // ---- admin dashboard ----
    if (path.startsWith("/api/admin/")) {
      return handleAdmin(env, req, path.slice(4));
    }
    // Legacy local clients may still report a result, but only GameRoom's
    // authoritative settlement can write match history, EXP or rewards.
    if (path === "/api/track/bot" && req.method === "POST") {
      const user = await getUser(env, req);
      const headers = { "Content-Type": "application/json", ...corsHeaders(env) };
      if (!user) return new Response(JSON.stringify({ ok: false }), { status: 401, headers });
      const body = (await req.json()) as { difficulty?: unknown };
      if (body.difficulty !== undefined && (typeof body.difficulty !== 'string' || !Object.hasOwn(BOT_FIRST_CLEAR_EXP, body.difficulty))) return Response.json({error:"invalid difficulty"},{status:400});
      return new Response(JSON.stringify({ ok: true, experience: null }), { headers });
    }
    // ---- 문의 접수 (요청사항/버그) — 로그인 없이도 허용(게스트 계정 대비) ----
    if (path === "/api/inquiry" && req.method === "POST") {
      const hdrs = { "Content-Type": "application/json", ...corsHeaders(env) };
      const user = await getUser(env, req);
      const b = (await req.json().catch(() => ({}))) as { title?: unknown; body?: unknown };
      const title = String(typeof b.title === "string" ? b.title : "").trim().slice(0, 100);
      const bodyTxt = String(typeof b.body === "string" ? b.body : "").trim().slice(0, 2000);
      if (!title || !bodyTxt) return new Response(JSON.stringify({ error: "제목과 내용을 입력해주세요" }), { status: 400, headers: hdrs });
      // 가벼운 남용 가드: 유저당 1시간 10건 (비로그인은 길이 캡만)
      if (user) {
        const cnt = await env.DB.prepare(`SELECT COUNT(*) AS n FROM inquiries WHERE user_id = ? AND created_at > ?`)
          .bind(user.id, Date.now() - 3600_000).first<{ n: number }>().catch(() => null);
        if ((cnt?.n ?? 0) >= 10) return new Response(JSON.stringify({ error: "잠시 후 다시 시도해주세요" }), { status: 429, headers: hdrs });
      }
      await env.DB.prepare(`INSERT INTO inquiries (id, user_id, title, body, created_at) VALUES (?,?,?,?,?)`)
        .bind(crypto.randomUUID(), user?.id ?? null, title, bodyTxt, Date.now()).run();
      return new Response(JSON.stringify({ ok: true }), { headers: hdrs });
    }
    // ---- presence heartbeat (real-time online counts; covers bot games too) ----
    if (path === "/api/presence" && req.method === "POST") {
      const user = await getSessionIdentity(env, req);
      if (!user) return new Response(JSON.stringify({ ok: false }), { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders(env) } });
      const body = (await req.json().catch(() => ({}))) as { state?: string };
      const state = ["menu", "queue", "online", "bot"].includes(body.state || "") ? body.state! : "menu";
      await env.DB.prepare(`INSERT INTO presence (user_id, state, ts) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET state=excluded.state, ts=excluded.ts`)
        .bind(user.id, state, Date.now()).run().catch(() => { /* best effort */ });
      return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", ...corsHeaders(env) } });
    }
    // ---- auth / REST ----
    // ---- 덱 프리셋 저장 (덱 빌더: 9슬롯 + 마켓 알림이) ----
    if (path === "/api/deck" && req.method === "POST") {
      const user = await getUser(env, req);
      const hdrs = { "content-type": "application/json", ...corsHeaders(env) };
      if (!user) return new Response(JSON.stringify({ error: "로그인이 필요합니다" }), { status: 401, headers: hdrs });
      const body = (await req.json().catch(() => null) ?? {}) as { deck?: unknown; decks?: unknown; selectSlot?: unknown };
      // A quick selection changes only the slot. Never replace newer decks with
      // a stale menu snapshot from another device.
      const slot = body.selectSlot;
      const result=await saveUserDecks(env,user,slot===undefined ? body :
        {decks:{...deckStoreForUser(user),sel:slot}});
      if(!result)return new Response(JSON.stringify({error:"invalid or unowned deck contents"}),{status:400,headers:hdrs});
      return new Response(JSON.stringify(result),{headers:hdrs});
    }

    if (path.startsWith("/api/")) {
      return handleAuth(env, req, path.slice(4)); // strip "/api"
    }

    // ---- matchmaking socket ----
    if (path === "/ws/queue") {
      const user = await getUser(env, req);
      // Room entry requires an account too. Anonymous waiters otherwise consume
      // real opponents and can never enter the rooms they are paired into.
      if (!user) return new Response("unauthorized", { status: 401 });
      const fwd = new URL(req.url);
      for (const key of ["uid","name","look","avatar","sleeve","furniture","effect","frame","deck","mmr"]) fwd.searchParams.delete(key);
      const look=activeLook(user);
      fwd.searchParams.set("look",JSON.stringify(look));
      if (user) { fwd.searchParams.set("uid", user.id); fwd.searchParams.set("name", user.display); fwd.searchParams.set("avatar", look.avatar); fwd.searchParams.set("sleeve", user.sleeve ?? ""); fwd.searchParams.set("furniture",user.furniture??""); fwd.searchParams.set("effect",user.effect??"default"); fwd.searchParams.set("frame",user.frame??"default"); fwd.searchParams.set("deck", (user.deck ?? []).join(",")); }
      // ranked queue: must be logged in; attach current MMR for band matching
      if (fwd.searchParams.get("mode") === "ranked") {
        if (!user) return new Response("unauthorized", { status: 401 });
        const r = await getRating(env, user.id).catch(() => null);
        fwd.searchParams.set("mmr", String(r?.mmr ?? 1000));
      }
      const stub = env.MATCHMAKER.get(env.MATCHMAKER.idFromName("global"));
      return stub.fetch(new Request(fwd.toString(), req));
    }

    // ---- game room socket ----
    if (path.startsWith("/ws/room/")) {
      // Never forward a public subpath to the DO's internal provisioning route.
      const roomId = path.slice("/ws/room/".length);
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(roomId)) return new Response("invalid room", { status: 400 });
      if (req.method !== "GET" || req.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response("expected websocket", { status: 426 });
      const user = await getUser(env, req);
      if (!user) return new Response("unauthorized", { status: 401 });
      const fwd = new URL(req.url);
      fwd.searchParams.set("uid", user.id);
      fwd.searchParams.set("name", user.display);
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(roomId));
      return stub.fetch(new Request(fwd.toString(), req));
    }

    if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders(env) });

    // everything else → the static client (SPA fallback handled by [assets]).
    // 단, 파일 확장자가 있는 경로(아트/사운드 등)가 SPA 셸로 폴백되면 200 text/html이
    // /art/* 의 max-age=604800과 함께 브라우저·CDN에 7일간 박제된다(2026-08-21 장애 재발).
    // 그런 미스는 정직한 404 + no-store로 돌려보낸다.
    const res = await env.ASSETS.fetch(req);
    const looksLikeFile = /\.[a-z0-9]{2,5}$/i.test(path) && !path.endsWith(".html");
    if (looksLikeFile && (res.headers.get("Content-Type") || "").includes("text/html")) {
      return new Response("not found", { status: 404, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" } });
    }
    return res;
  },
};
