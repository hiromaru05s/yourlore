import assert from 'node:assert/strict';
import { onboardingFixture } from './fixtures/onboardingEnv.mjs';
const f = await onboardingFixture();
const {
  db,
  lib: { COLLECTIBLE_STARTERS: ids },
} = f;
const save = (data, user = 'a') =>
  db.prepare('UPDATE users SET starter_cards=? WHERE id=?').run(JSON.stringify(data), user);
const read = async (user = 'a') => (await f.call('/collection', undefined, user)).json();
const claim = (target, user = 'a', account = user) =>
  f.call('/collection/achievements', { target, account, amount: 999999 }, user);
const find = (state, id) => state.archive.goals.find((g) => g.id === id);
const full = Object.fromEntries(ids.map((id) => [id, 8]));
try {
  f.addUser('a', 100);
  f.addUser('b', 0);
  f.addUser('legacy', 0);
  db.prepare('INSERT INTO rewards VALUES(?,?,100,?)').run('legacy', 'archive:paid:frame.unique.5', Date.now());
  const prior = find(await read('legacy'), 'frame.unique.5');
  assert.equal(prior.category, 'effect');
  assert(prior.earned && prior.claimed);
  assert.equal((await (await claim('frame.unique.5', 'legacy')).json()).archive.granted, 0);
  const empty = await read();
  assert.equal(empty.archive.goals.length, 47);
  assert.equal(new Set(empty.archive.goals.map((g) => g.id)).size, 47);
  assert.deepEqual(empty.archive.items.avatarFrame, ['silver']);
  assert.deepEqual(empty.archive.items.effect, ['default']);
  assert.deepEqual(empty.archive.items.character, ['SEEKER_HOODED', 'NPC_NOEL', 'NPC_VERA']);
  assert.deepEqual(empty.archive.items.field, ['ivory', 'onyx']);
  assert.equal(empty.archive.items.sleeve.length, 2);
  assert.deepEqual(empty.archive.items.background, ['plain', 'black']);
  assert(!empty.archive.goals.some((g) => g.earned));
  assert.equal(find(empty, 'frame.unique.5').current, 0);
  assert.equal(find(empty, 'character.unique.1').current, 0);
  assert.equal(find(empty, 'background.unique.3').current, 0);
  assert.equal(find(empty, 'starter.total.10').current, 2);
  assert.equal(find(empty, 'starter.each.2').current, 1);
  assert.equal(find(empty, 'starter.each.3').current, 0);
  assert.equal((await f.call('/social/me', { background: 'navy' }, 'a')).status, 400);
  assert.equal((await f.call('/social/me', { background: 'black' }, 'a')).status, 200);
  db.prepare("UPDATE users SET profile_background='sky' WHERE id='a'").run();
  assert.equal((await (await f.call('/auth/me', undefined, 'a')).json()).user.background, 'plain');
  assert.equal((await claim('all', 'unknown')).status, 401);
  assert.equal((await claim('all', 'a', 'b')).status, 400);
  assert.equal((await claim('rare.each.8')).status, 409);
  assert.equal((await claim('__proto__')).status, 409);
  for (const n of [10, 20, 30, 50, 100]) {
    save({ STARTER_CHEST: n, motion: { STARTER_CHEST: n + 1 } });
    const at = await read();
    assert(!find(at, 'starter.total.' + n).earned);
    assert(find(at, 'rare.total.' + n).earned);
    save({ STARTER_CHEST: n + 1 });
    assert(find(await read(), 'starter.total.' + n).earned);
  }
  const first = ids.find((id) => id !== 'STARTER_CHEST');
  save({ ...full, [first]: 7, motion: full });
  const almost = await read();
  assert.equal(find(almost, 'starter.each.8').current, ids.length - 1);
  assert(!find(almost, 'starter.each.8').earned);
  assert(find(almost, 'rare.each.8').earned);
  save({ ...full, motion: full });
  const ready = await read();
  assert.equal(ready.archive.goals.filter((g) => g.earned && ['starter', 'rare'].includes(g.category)).length, 34);
  const before = ready.credits;
  f.fail((sql) => sql.startsWith('UPDATE users SET credits=credits+changes()'));
  await assert.rejects(claim('starter.each.8'), /injected/);
  f.fail();
  assert(!find(await read(), 'starter.each.8').claimed);
  const claims = await Promise.all(
    ['starter.each.8', 'starter.each.8', 'all', 'all'].map(async (id) => (await claim(id)).json()),
  );
  const total = ready.archive.goals.filter((g) => g.earned).length * 100;
  assert.equal(
    claims.reduce((n, r) => n + r.archive.granted, 0),
    total,
  );
  assert.equal((await read()).credits, before + total);
  assert.equal((await (await claim('all')).json()).archive.granted, 0);
  save({});
  assert(find(await read(), 'starter.each.8').claimed);
  save(full);
  assert.equal((await (await claim('starter.each.8')).json()).archive.granted, 0);
  // No collection GET before dismantling. The original completion still counts.
  save(full, 'b');
  const scrap = await f.call(
    '/collection/scrap',
    { requestId: crypto.randomUUID(), bulk: false, lines: [{ key: first, before: 8, count: 1 }] },
    'b',
  );
  assert.equal(scrap.status, 200);
  assert(find(await read('b'), 'starter.each.8').earned);
  assert.equal((await (await claim('starter.each.8', 'b')).json()).archive.granted, 100);
  db.prepare('UPDATE users SET sleeves=? WHERE id=?').run(
    JSON.stringify([
      'frame:mirror-silver',
      'frame:mirror-silver',
      'frame:nacre-prism',
      'frame:flowing-gold',
      'frame:obsidian-ember',
      'effect:crystal-facets',
      'effect:crystal-facets',
      'furniture:gacha-rose',
      'invalid',
    ]),
    'b',
  );
  db.prepare('INSERT INTO user_emotes(user_id,owned,equipped) VALUES(?,?,?)').run(
    'b',
    JSON.stringify(['emote:gg', 'emote:gg', 'emote:thanks', 'emote:greet', 'fake']),
    '[]',
  );
  for (const id of ['free:50', 'paid:30', 'paid:40', 'paid:50'])
    db.prepare('INSERT INTO rewards VALUES(?,?,0,?)').run('b', 'pass:library-01-festival:' + id, Date.now());
  const items = await read('b');
  assert.equal(items.archive.items.character.length, 5);
  assert.equal(items.archive.items.character.filter((id) => id === 'pass:lumi').length, 1);
  assert.deepEqual(items.archive.items.avatarFrame, ['silver']);
  assert.equal(items.archive.items.effect.length, 6);
  assert.equal(items.archive.items.frame.length, 5);
  assert.equal(find(items, 'frame.unique.5').category, 'effect');
  assert.equal(find(items, 'frame.unique.5').current, 5);
  assert.equal((await (await claim('frame.unique.5', 'b')).json()).archive.granted, 100);
  assert.equal((await (await claim('frame.unique.5', 'b')).json()).archive.granted, 0);
  assert(find(await read('b'), 'frame.unique.5').claimed);
  assert(find(items, 'character.unique.2').earned);
  assert(find(items, 'frame.unique.5').earned);
  assert(!find(items, 'frame.unique.10').earned);
  assert.equal(items.archive.items.emote.length, 3);
  assert.deepEqual(items.archive.items.field, ['ivory', 'onyx', 'pass:field']);
  assert.equal(items.archive.items.background.length, 3);
  assert.equal(find(items, 'background.unique.3').current, 1);
  assert.deepEqual(items.archive.items.graveyard, items.archive.items.stand);
  assert.equal((await (await claim('emote.unique.3', 'b')).json()).archive.granted, 100);
  console.log(
    'PASS 47 collection achievements, thresholds, editions, ownership, concurrent claims, rollback, replay, pre-scrap retention',
  );
} finally {
  await f.close();
}
