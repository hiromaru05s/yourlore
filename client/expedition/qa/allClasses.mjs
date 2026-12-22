// Only the full-roster simulations load these unpublished class designs.
// Node runs each test file in isolation. Release tests use the shipped roster.
import { roster, definitions } from '../src/classData.mjs';

for (const row of [
 ['elf','エルフ','ELF',32,85,'green',5,'森の息吹','各戦闘で最初に魔法を使うと、HPを3回復。',['attune','elf','keeper','HALF_ELF','ELF','heal']],
 ['mage','魔法使い','FIRE_MASTER',27,100,'blue',6,'魔力の還流','各戦闘で最初に魔法を使うと、マナ＋1。',['attune','scout','arrow','fireball','flow','mage']],
 ['goblin','ゴブリン','GOBLIN',29,155,'red',2,'先陣の雄叫び','各戦闘で最初に召喚したモンスターの攻撃力＋2。',['attune','goblin','goblin','raider','leader','arrow']],
 ['demon','魔族','TDE2',44,60,'black',2,'黒曜の鎧','戦闘開始時に防壁＋5。',['attune','echo','scout','drain','demon','TDE3']]
]) {
  const entry = roster.find(([id]) => id === row[0]);
  entry.push(...row.slice(3));
}
Object.assign(definitions, {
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
});
