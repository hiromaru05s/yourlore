import test from 'node:test';
import assert from 'node:assert/strict';
import { RACES, raceFor, playableRun, STARTER } from '../src/catalog.mjs';
import { definitions } from '../src/classData.mjs';
import { apply, caps, fresh, duelStep } from '../src/engine.mjs';
import { classSkills, skillTray } from '../src/skills.mjs';

test('only human has published class details, skills, purchases and departures', () => {
  const s = fresh();
  s.profile.points = 100;
  assert.deepEqual(Object.keys(definitions), ['human']);
  assert.deepEqual(RACES.filter(r => !r.locked).map(r => r.id), ['human']);
  for (const origin of ['elf', 'mage', 'goblin', 'demon']) {
    const row = RACES.find(r => r.id === origin);
    assert.deepEqual(Object.keys(row).sort(), ['art', 'id', 'locked', 'name']);
    assert.equal(raceFor(origin), undefined);
    assert.deepEqual(classSkills(origin), []);
    assert.equal(skillTray({origin}), null);
    assert.throws(() => apply(s, 'START', {origin}));
    assert.throws(() => apply(s, 'UNLOCK', {origin, id: 'slot7'}));
  }
  assert.throws(() => apply(s, 'UNLOCK', {origin: 'human', id: 'skill-meteor'}));
  const human = apply(apply(s, 'UNLOCK', {id: 'skill-charge'}), 'START');
  assert.equal(human.run.origin, 'human');
  assert.ok(human.run.learnedSkills.includes('skill-charge'));
  delete human.run.origin;
  assert.ok(playableRun(human.run));
  assert.equal(classSkills(human.run.origin).length, 4);
});

test('a locked save stays intact until an explicit human restart', () => {
  const old = apply(apply(fresh(), 'START'), 'MOVE', {id: '1:2'});
  old.run.origin = old.profile.lastOrigin = 'mage';
  old.run.wins = 2;
  old.profile.unlocks = ['mage-save2', 'mage-skill-meteor'];
  const original = structuredClone(old);
  assert.equal(caps(old.profile).save, 1);
  assert.equal(playableRun(old.run), false);
  assert.throws(() => duelStep(old, {type: 'endTurn'}), /ロック/);
  assert.throws(() => apply(old, 'DUEL', {type: 'skill', id: 'skill-meteor'}), /ロック/);
  assert.throws(() => apply(old, 'START'), /進行中/);
  assert.throws(() => apply(old, 'START', {origin: 'elf', replace: true}));
  const next = apply(old, 'START', {replace: true});
  assert.deepEqual(old, original);
  assert.equal(next.run.origin, 'human');
  assert.deepEqual(next.profile.lastLoadout, STARTER);
  assert.deepEqual(next.profile.unlocks, original.profile.unlocks);
  assert.equal(next.profile.points, 15);
  assert.equal(next.profile.runs, 1);
});
