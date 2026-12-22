import { makeCtx, gainShield } from './lore-rules.mjs';
import { raceFor } from './catalog.mjs';
const definitions = {
  human: [
    ['guard', '盾の陣', 1, 'SELECTED_SHIELD', '防壁を4得る', { shield: 4 }],
    ['rally', '連携斬り', 2, 'SELECTED_SWORD', '敵本体に3＋味方の数だけダメージ', { hit: 3, army: 1 }],
    ['counsel', '軍議', 1, 'KNIGHT_TEACH', '1枚引き、防壁を2得る', { draw: 1, shield: 2 }],
    ['charge', '盾壁突撃', 3, 'SHIELD_STRIKE', '敵本体に4＋防壁の半分のダメージ', { hit: 4, bash: 1 }],
  ],
  elf: [
    ['sprout', '若葉の守り', 1, 'GROWTH', 'HPを2回復し、防壁を2得る', { heal: 2, shield: 2 }],
    ['arrow', '精霊の矢', 2, 'SPIRIT_RESONANCE', '敵本体に3ダメージ、HPを2回復', { heal: 2, hit: 3 }],
    ['guide', '森の導き', 1, 'ELF_HAVEN', '1枚引き、HPを2回復', { draw: 1, heal: 2 }],
    ['blessing', '世界樹の祝福', 3, 'WORLD_TREE', 'HPを5回復し、防壁を5得る', { heal: 5, shield: 5 }],
  ],
  mage: [
    ['bolt', '火弾', 1, 'FIRE_ARROW', '敵本体に3ダメージ', { hit: 3 }],
    ['cycle', '魔力循環', 0, 'MANA_CYCLE', 'マナを2得る', { mana: 2 }],
    ['decipher', '魔導書の解読', 1, 'QUICK_GRIMOIRE', '1枚引き、マナを1得る', { draw: 1, mana: 1 }],
    ['meteor', '星落とし', 4, 'FIRE_METEOR', '敵本体に8ダメージ', { hit: 8 }],
  ],
  goblin: [
    ['stone', '投げ石', 1, 'GOBLIN_RAIDER', '敵本体に2ダメージ、2Gを得る', { hit: 2, gold: 2 }],
    ['loot', '略奪', 2, 'GUILD_CHEST', '敵本体に3ダメージ、5Gを得る', { hit: 3, gold: 5 }],
    ['bargain', '傭兵の取引', 0, 'MERCH1', '5G払い、マナを2得る', { gold: -5, mana: 2 }],
    ['raid', '総攻撃', 3, 'GOBLIN_PARTY', '敵本体に3＋味方の数×2ダメージ', { hit: 3, army: 2 }],
  ],
  demon: [
    ['pact', '血の契約', 0, 'BLOOD_RITE', 'HPを2払い、マナを2得る', { pay: 2, mana: 2 }],
    ['drain', '吸命', 2, 'BLOOD_JOY', '敵本体に3ダメージ、HPを3回復', { hit: 3, heal: 3 }],
    ['armor', '黒血の鎧', 1, 'BLOOD_SHIELD', 'HPを2払い、防壁を7得る', { pay: 2, shield: 7 }],
    ['inferno', '獄炎', 3, 'QUICK_HELLFIRE', 'HPを3払い、敵本体に9ダメージ', { pay: 3, hit: 9 }],
  ],
};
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
export const classSkills = (origin) => skills[raceFor(origin)?.id ?? 'human'];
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
  const race = raceFor(r.origin) ?? raceFor('human');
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
