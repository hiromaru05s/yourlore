// Locked entries expose only the picker label and portrait. Keep unreleased
// stats, starting decks and skill definitions outside the published src tree.
export const STARTER=['attune','scout','scout','smith','smith','berserk'];
export const roster=[
 ['human','人間','M3',35,100,'white',3,'異色の連携','戦闘ごとに、初めて使う色のカードで防壁＋2。',STARTER],
 ['elf','エルフ','ELF'],
 ['mage','魔法使い','FIRE_MASTER'],
 ['goblin','ゴブリン','GOBLIN'],
 ['demon','魔族','TDE2']
];
export const definitions = {
  human: [
    ['guard', '盾の陣', 1, 'SELECTED_SHIELD', '防壁を4得る', { shield: 4 }],
    ['rally', '連携斬り', 2, 'SELECTED_SWORD', '敵本体に3＋味方の数だけダメージ', { hit: 3, army: 1 }],
    ['counsel', '軍議', 1, 'KNIGHT_TEACH', '1枚引き、防壁を2得る', { draw: 1, shield: 2 }],
    ['charge', '盾壁突撃', 3, 'SHIELD_STRIKE', '敵本体に4＋防壁の半分のダメージ', { hit: 4, bash: 1 }],
  ],
};
