import './allClasses.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, caps, fresh, chooseBattle } from '../src/engine.mjs';
import { classSkills, skillTray } from '../src/skills.mjs';
import { RACES } from '../src/catalog.mjs';

function profile(points = 45) {
  const s = fresh();
  s.profile.points = s.profile.total = points;
  return s;
}
const unlock = (s, origin, id) => apply(s, 'UNLOCK', { origin, id });
const cast = (s, id) => apply(s, 'DUEL', { type: 'skill', id });
function battle(s, origin) {
  const start = apply(s, 'START', { origin, seed: 'class-test' });
  return apply(start, 'MOVE', { id: '1:2' });
}

test('legacy slots apply to all classes and only new purchases are scoped', () => {
  let s = profile(100);
  s.profile.unlocks = ['slot7'];
  s = unlock(s, 'elf', 'slot8');
  s = unlock(s, 'elf', 'save2');
  s = unlock(s, 'elf', 'relic2');
  assert.equal(s.profile.points, 20);
  assert.deepEqual(caps(s.profile, 'elf'), { slots: 8, save: 2, relic: 2 });
  assert.deepEqual(caps(s.profile, 'human'), { slots: 7, save: 1, relic: 1 });
  assert.throws(() => unlock(s, 'elf', 'slot8'));
  assert.throws(() => unlock(s, 'mage', 'slot7'));
  assert.throws(() => unlock(s, 'human', 'slot9'));
  assert.throws(() => unlock(s, 'mage', 'skill-meteor'), /ポイント/);
  assert.throws(() => unlock(s, 'human', 'skill-decipher'));
  assert.throws(() => unlock(s, 'elf', 'skill-sprout'));
  assert.throws(() => unlock(s, 'unknown', 'skill-counsel'));
  assert.throws(() => unlock(battle(s, 'mage'), 'mage', 'skill-decipher'), /帰還/);
  assert.equal(s.profile.points, 20);
});

for (const { id: origin } of RACES) {
  test(origin + ' has two free and two purchasable skills with persistent costs, effects and turn limits', () => {
    const list = classSkills(origin);
    assert.deepEqual(
      list.map((s) => s.price),
      [0, 0, 15, 30],
    );
    const base = battle(profile(), origin);
    assert.deepEqual(
      skillTray(base.run).skills.map((s) => s.reason),
      ['', '', '未解禁', '未解禁'],
    );
    let s = profile();
    for (const item of list.filter((s) => s.price)) {
      assert.throws(() => cast(base, item.id), /未解禁/);
      s = unlock(s, origin, item.id);
      assert.throws(() => unlock(s, origin, item.id), /条件/);
    }
    assert.equal(s.profile.points, 0);
    const active = battle(JSON.parse(JSON.stringify(s)), origin);
    const r = active.run;
    r.battle.game.players[0].hp = r.hp = r.maxHp - 7;
    for (const { id, mana, effect: a } of list) {
      const next = cast(active, id);
      const [p, o] = next.run.battle.game.players;
      assert.equal(p.mana, 4 - mana + (a.mana || 0));
      assert.equal(o.hp, r.battle.enemy.hp - (a.hit || 0));
      assert.equal(p.hp, r.hp + (a.heal || 0) - (a.pay || 0));
      assert.equal(next.run.hp, p.hp);
      assert.equal(p.shield, (origin === 'demon' ? 5 : 0) + (a.shield || 0));
      assert.equal(p.hand.length, 5 + (a.draw || 0));
      assert.equal(next.run.gold, r.gold + (a.gold || 0));
      assert.throws(() => cast(JSON.parse(JSON.stringify(next)), id), /使用済み/);
    }
  });
}
test('resources, pending choices and turns are enforced even outside the UI', () => {
  const s = battle(profile(), 'demon');
  s.run.battle.game.players[0].hp = 2;
  assert.throws(() => cast(s, 'skill-pact'), /HP不足/);
  const g = battle(unlock(profile(), 'goblin', 'skill-bargain'), 'goblin');
  g.run.gold = 4;
  assert.throws(() => cast(g, 'skill-bargain'), /G不足/);
  const m = battle(profile(), 'mage');
  m.run.battle.game.players[0].mana = 0;
  assert.throws(() => cast(m, 'skill-bolt'), /マナ不足/);
  m.run.battle.game.pending = { reason: 'attack' };
  assert.throws(() => cast(m, 'skill-cycle'));
  const legacy = battle(profile(), 'human');
  delete legacy.run.origin;
  delete legacy.run.learnedSkills;
  let next = cast(legacy, 'skill-guard');
  assert.equal(next.run.battle.game.players[0].shield, 4);
  next = apply(next, 'DUEL', { type: 'endTurn' });
  assert.throws(() => cast(next, 'skill-guard'));
  for (let i = 0; next.run.battle.game.cur === 1 && i < 10; i++) {
    const a = chooseBattle(next);
    next = apply(next, a.type, a.a);
  }
  assert.equal(cast(next, 'skill-guard').run.battle.game.players[0].shield, 4);
});
test('a finishing skill resolves the encounter exactly once', () => {
  const s = battle(profile(), 'mage');
  s.run.battle.game.players[1].hp = 3;
  const next = cast(s, 'skill-bolt');
  assert.equal(next.run.phase, 'reward');
  assert.equal(next.run.wins, 1);
  assert.throws(() => cast(next, 'skill-bolt'));
});
