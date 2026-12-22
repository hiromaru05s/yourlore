import { makeCtx, gainShield } from './lore-rules.mjs';
import { raceFor } from './catalog.mjs';
import { definitions } from './classData.mjs';
export const color = { human: '#ffdc96', elf: '#99e8bd', mage: '#a6d7ff', goblin: '#ffb98e', demon: '#dfb5ff' };

// Stable keys are stored in the profile and the active encounter, never list positions.
const skills = Object.fromEntries(
  Object.entries(definitions).map(([id, rows]) => [
    id,
    rows.map(([key, name, mana, art, text, effect], i) => ({
      id: 'skill-' + key,
      name,
      mana,
      art,
      text,
      effect,
      price: [0, 0, 15, 30][i],
    })),
  ]),
);
export const classSkills = (origin) => skills[raceFor(origin ?? 'human')?.id] ?? [];
export const learned = (p, origin, skill) => !skill.price || p.unlocks.includes(origin + '-' + skill.id);
export function reason(r, s) {
  const b = r.battle,
    g = b.game,
    p = g.players[0];
  if (!s || (s.price && !r.learnedSkills?.includes(s.id))) return '未解禁';
  if (g.cur || g.pending || g.over) return '操作待ち';
  if (b.usedSkills?.[s.id] === g.turn) return '使用済み';
  if (s.mana > p.mana) return 'マナ不足';
  const a = s.effect;
  if (a.pay && a.pay >= p.hp) return 'HP不足';
  if (a.gold < 0 && r.gold < -a.gold) return 'G不足';
  if (a.draw && !p.deck.length && !p.discard.length) return '引ける札なし';
  return '';
}
export function skillTray(r) {
  const race = raceFor(r.origin ?? 'human');
  if (!race) return null;
  return {
    name: race.name,
    portrait: race.art,
    tint: color[race.id],
    gold: r.gold,
    skills: classSkills(race.id).map((s) => ({ ...s, reason: reason(r, s) })),
  };
}
export function cast(r, id, events) {
  const skill = classSkills(r.origin).find((s) => s.id === id);
  const stop = reason(r, skill);
  if (stop) throw Error(stop);
  const b = r.battle,
    g = b.game,
    [p, o] = g.players,
    { name, mana, effect: a } = skill,
    ctx = makeCtx(g, events);
  (b.usedSkills ??= {})[id] = g.turn;
  ctx.log('固有スキル　' + name);
  p.mana += (a.mana || 0) - mana;
  if (a.gold) r.gold += a.gold;
  if (a.pay) p.hp -= a.pay;
  if (a.draw) ctx.drawN(p, a.draw);
  if (a.shield) gainShield(g, ctx, p, a.shield);
  if (a.heal && p.hp < r.maxHp) ctx.heal(p, Math.min(r.maxHp - p.hp, a.heal), undefined, r.maxHp - p.hp);
  if (a.hit)
    ctx.dealDamage(
      o,
      a.hit + (a.army || 0) * p.field.length + (a.bash ? Math.floor(p.shield / 2) : 0),
      name,
      name,
      0,
    );
}
