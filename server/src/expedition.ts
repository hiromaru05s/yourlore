import type { Env } from './env';

export const EXPEDITION_SAVE_PATH = '/api/expedition/save';
const headers = {'Cache-Control': 'private, no-store'};
const error = (status: number, message: string) => Response.json({error:message}, {status, headers});
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

// Save values are plain data, never HTML. Bound nesting before serializing.
function safeTree(value: unknown, depth = 0): boolean {
  if (depth > 48) return false;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'string') return !/[<"]/.test(value);
  if (value && typeof value === 'object') return Object.entries(value).every(([key,child]) =>
    !['__proto__','prototype','constructor'].includes(key) && !/[<"]/.test(key) && safeTree(child,depth+1));
  return true;
}

// This is private, client-authored progress. Never use it to award account currency or PvP items.
function validSave(s: unknown): s is {revision:number} {
  if (!record(s) || !safeTree(s) || s.version !== 1 || !count(s.revision) || !s.revision) return false;
  const p = s.profile, r = s.run;
  if (!record(p) || ![p.points,p.runs,p.total,p.best].every(count) ||
      ![p.cards,p.unlocks,p.relics,p.lastLoadout,p.lastRelics].every(a =>
        Array.isArray(a) && a.every(id => typeof id === 'string' && /^[\w-]+$/.test(id)))) return false;
  if (r === null) return true;
  if (!record(r) || !count(r.stage) || r.stage < 1 || r.stage > 5 || !count(r.row) ||
      !Array.isArray(r.map) || !Array.isArray(r.deck) ||
      typeof r.phase !== 'string' || !['map','gather','battle','merchant','event','reward','result','closed'].includes(r.phase)) return false;
  if (r.phase === 'battle' && !(record(r.battle) && record(r.battle.game) &&
      Array.isArray(r.battle.game.players) && r.battle.game.players.length === 2)) return false;
  return true;
}

export async function handleExpeditionSave(env: Env, req: Request, user: {id:string} | null): Promise<Response> {
  if (!user) return error(401, 'login required');
  // Never take a storage key from the client. Reject stale tabs after a session switch.
  if (req.headers.get('X-Lore-Account') !== user.id) return error(403, 'account changed');
  if (req.method === 'GET') {
    const row = await env.DB.prepare('SELECT payload FROM expedition_saves WHERE user_id=?')
      .bind(user.id).first<{payload:string}>();
    return new Response(row?.payload ?? 'null', {headers:{...headers,'Content-Type':'application/json'}});
  }
  if (req.method !== 'POST') return error(405, 'method not allowed');
  if (req.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return error(415, 'expected JSON');
  const {previousRevision:prev, save} = await req.json<{previousRevision:unknown;save:unknown}>();
  if (!count(prev) || !validSave(save) || (prev !== 0 && save.revision !== prev+1)) return error(400, 'invalid save');
  const payload = JSON.stringify(save);
  // Only an empty slot may import a legacy snapshot with a higher revision.
  const write = prev === 0
    ? env.DB.prepare('INSERT INTO expedition_saves (user_id,revision,payload,updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO NOTHING')
      .bind(user.id,save.revision,payload,Date.now())
    : env.DB.prepare('UPDATE expedition_saves SET revision=?,payload=?,updated_at=? WHERE user_id=? AND revision=?')
      .bind(save.revision,payload,Date.now(),user.id,prev);
  const result = await write.run();
  // An acknowledgement can be lost after a successful write. Repeating that
  // exact request is safe, but another device's different progress must win.
  if (!result.meta.changes && !await env.DB.prepare('SELECT 1 FROM expedition_saves WHERE user_id=? AND revision=? AND payload=?')
      .bind(user.id,save.revision,payload).first()) return error(409, 'progress changed');
  return Response.json({revision:save.revision},{headers});
}
