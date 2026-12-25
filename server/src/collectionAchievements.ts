import {
  achievementBlue,
  collectionItems,
  itemGoals,
  starterGoals,
  type Archive,
  type Goal,
} from '../../client/src/shared/collectionAchievements';
import type { StarterCollection } from '../../client/src/shared/collection';
import { passRewards, season } from '../../client/src/shared/seasonPass';
import { receipt } from './seasonPass';
import type { Env } from './env';

const earnedKey = 'archive:earned:',
  paidKey = 'archive:paid:';
const reached = (goals: Goal[]) => goals.filter((g) => g.current >= g.target).map((g) => earnedKey + g.id);
function rememberGoals(db: Env['DB'], uid: string, keys: string[]) {
  return db
    .prepare(
      `INSERT OR IGNORE INTO rewards(user_id,key,amount,created_at)
   SELECT ?,value,0,? FROM json_each(?)`,
    )
    .bind(uid, Date.now(), JSON.stringify(keys));
}
// Capture the pre-scrap snapshot even for legacy clients that never open the archive.
export function beforeScrap(db: Env['DB'], uid: string, normal: StarterCollection, animated: StarterCollection) {
  return rememberGoals(db, uid, reached(starterGoals(normal, animated)));
}

export async function readArchive(
  db: Env['DB'],
  uid: string,
  normal: StarterCollection,
  animated: StarterCollection,
  inventory: string[],
): Promise<Archive> {
  const row = await db
    .prepare(
      `SELECT
  (SELECT json_group_array(key) FROM rewards WHERE user_id=? AND (key GLOB 'archive:*' OR key GLOB ?)) AS receipts,
  (SELECT owned FROM user_emotes WHERE user_id=?) AS emotes`,
    )
    .bind(uid, 'pass:' + season + ':*', uid)
    .first<{ receipts: string; emotes: string | null }>();
  if (!row) throw Error('Missing collection');
  const receipts = new Set<string>(JSON.parse(row.receipts));
  const pass = passRewards.flatMap((r, i) => (r && 'item' in r && receipts.has(receipt(i)) ? [r.item] : []));
  let emotes: unknown;
  try {
    emotes = JSON.parse(row.emotes ?? '[]');
  } catch {
    emotes = [];
  }
  const items = collectionItems(inventory, Array.isArray(emotes) ? emotes : [], pass);
  const goals = [...starterGoals(normal, animated), ...itemGoals(items)];
  const pending = reached(goals).filter((key) => !receipts.has(key));
  if (pending.length) await rememberGoals(db, uid, pending).run();
  return {
    items,
    granted: 0,
    goals: goals.map((g) => {
      const claimed = receipts.has(paidKey + g.id);
      return { ...g, claimed, earned: claimed || g.current >= g.target || receipts.has(earnedKey + g.id) };
    }),
  };
}

// Only server-evaluated, permanent unlocks are eligible. The batch serializes
// single and bulk claims and rolls back the balance if a receipt cannot be saved.
export async function grantGoals(db: Env['DB'], uid: string, archive: Archive, target: string) {
  const eligible = archive.goals.filter((g) => g.earned && (target === 'all' || g.id === target));
  if (!eligible.length) return null;
  const keys = JSON.stringify(eligible.map((g) => paidKey + g.id));
  const [insert] = await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO rewards(user_id,key,amount,created_at)
    SELECT ?,value,?,? FROM json_each(?)`,
      )
      .bind(uid, achievementBlue, Date.now(), keys),
    db.prepare('UPDATE users SET credits=credits+changes()*? WHERE id=?').bind(achievementBlue, uid),
  ]);
  return insert.meta.changes * achievementBlue;
}
