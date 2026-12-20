import {records,PASSIVES,DB} from './lore-rules.mjs';
export const COLORS=['white','green','blue','red','black'];
export const COLOR={white:{name:'無',hex:'#d4dcdf'},green:{name:'緑',hex:'#79bf97'},blue:{name:'青',hex:'#74b3ee'},red:{name:'赤',hex:'#e48a77'},black:{name:'漆黒',hex:'#b291d6'}};
// Expedition saves use these original keys. Only the shared card ID enters battle.
const legacy={
 attune:'STARTER_MANA',scout:'M3',smith:'APPRENTICE_ARMORER',berserk:'GM5_0',
 guard:'M5',captain:'CAPTAIN',elf:'VITAL2',keeper:'VITAL3',mage:'FIRE_MASTER',
 goblin:'GOBLIN',leader:'GOBLIN_LEADER',raider:'GOBLIN_RAIDER',demon:'TDE2',
 oracle:'ATTUNE_RESEARCH',arrow:'FIRE_ARROW',fireball:'FIRE_BALL',flow:'MANA_CYCLE',
 focus:'KNIGHT_TEACH',ward:'SELECTED_SHIELD',heal:'GRAPE2',order:'TRAINING_GROUND',
 sacrifice:'NO_PAIN',drain:'TDE1',echo:'ATTUNE_RETURN'
};
const keys=Object.fromEntries(Object.entries(legacy).map(([k,id])=>[id,k]));
// Colours and merchant tiers belong only to the expedition economy.
function affinity(c){
 const tag=c.id+' '+c.name;
 if(/VITAL|ELF|GRAPE|WORLD_TREE|DEW|世界樹|エルフ|雫|ぶどう|森/.test(tag))return 'green';
 if(/GOBLIN|DICE|DRAGON|TRAINING_GROUND|ゴブリン|竜|ダイス|カジノ/.test(tag))return 'red';
 if(/TDE|HEX|DEMON|BLOOD|NO_PAIN|CURSE|VAMP|呪い|魔族|吸血|暗黒|アサシン/.test(tag))return 'black';
 if(/FIRE|RUNE|MANA_CYCLE|ATTUNE_RESEARCH|マナ|ルーン|魔術|ファイア/.test(tag))return 'blue';
 return ({'포식':'red','고독':'black','시초':'blue','마족':'black'})[DB[c.id]?.tribe]||'white';
}
export const CARDS=records.filter(c=>c.obtainable).map(c=>({
 ...c,polishable:c.kind==='monster'||(c.kind==='spell'&&c.value>0&&
   ['dmg','draw','hpUp','heal','buffAllDef','buffAllTurn','manaUp'].includes(DB[c.id]?.act)),
 id:keys[c.id]||c.id,loreId:c.id,color:affinity(c),tier:c.cost>3?2:1,
 text:[c.passives.map(key=>'【'+PASSIVES[key].ja.name+'】').join(''),c.text].filter(Boolean).join(' '),
}));
export const C=Object.fromEntries(CARDS.map(c=>[c.id,c]));
export const byLoreId=Object.fromEntries(CARDS.map(c=>[c.loreId,c]));
for(const key in legacy)if(!C[key])throw Error('Missing legacy card '+key);
export const STARTER=['attune','scout','scout','smith','smith','berserk'];
export const RELICS=[
 {id:'compass',name:'五彩の羅針盤',art:'ATTUNE_RESEARCH',color:'white',text:'各戦闘、3色目のカードを使うと2枚引き、マナ+1。'},
 {id:'banner',name:'遠征の旗印',art:'TRAINING_GROUND',color:'white',text:'各戦闘、最初のモンスターの攻撃+2、体力+2。'},
 {id:'lens',name:'蒼い共鳴レンズ',art:'FIRE_ART',color:'blue',text:'各ターン、2枚目の魔法でマナ+1。'},
 {id:'seed',name:'世界樹の種',art:'ELF_HAVEN',color:'green',text:'各戦闘、最初の魔法でHPを3回復。'},
 {id:'drum',name:'集落の戦鼓',art:'GOBLIN_LEADER',color:'red',text:'各戦闘の初手を1枚増やす。'},
 {id:'fang',name:'黒曜の牙',art:'TDE2',color:'black',text:'各ターン、最初に敵モンスターを倒すとマナ+1。'},
 {id:'purse',name:'旅商の秤',art:'MERCH1',color:'white',text:'商人で買うたび3G還元。予約とリロールには適用しない。'},
 {id:'stone',name:'守りの記章',art:'SELECTED_SHIELD',color:'green',text:'毎ターン開始時、本体の防壁+3。'},
];export const R=Object.fromEntries(RELICS.map(r=>[r.id,r]));
export const ITEMS={potion:{name:'回復薬',text:'HPを12回復。戦闘中にも使える。',art:'GRAPE2'},mana:{name:'濃縮マナ',text:'戦闘中、マナ+3。',art:'ATTUNE_MANAFLOW'},bomb:{name:'火薬瓶',text:'戦闘中、敵全体に8ダメージ。',art:'FIRE_BALL'}};
export const NODES={
 gather:{name:'採取',glyph:'gem',art:'ATTUNE_MANAFLOW',desc:'この泉での採取は1回限り。追加1手で異なる3色のエレメンタルを1個ずつ獲得する。'},
 merchant:{name:'商人',glyph:'bag',art:'MERCH1',desc:'5品から2点まで購入。道具の売却や次回の予約もできる。'},battle:{name:'戦闘',glyph:'swords',art:'INFKNIGHT',desc:'勝利：25G・カード候補・エレメンタル'},elite:{name:'精鋭戦闘',glyph:'elite',art:'SPEAR_AND_SHIELD',desc:'勝利：50G・希少カード候補・永続エレメンタル'},rest:{name:'休憩',glyph:'camp',art:'ELF_HAVEN',desc:'HPを15回復。'},heal:{name:'治癒魔法',glyph:'heal',art:'GRAPE2',desc:'30GでHPを50回復。'},forge:{name:'鍛冶工房',glyph:'forge',art:'BLACKSMITH',desc:'1枚を強化。威力・軽量化・護符から選ぶ。'},observe:{name:'観測',glyph:'eye',art:'ATTUNE_RETURN',desc:'3つの記録から1枚を再現。選んだカードが加わる。'},rune:{name:'ルーン研究',glyph:'rune',art:'ATTUNE_RESEARCH',desc:'経験+2。25%で+3。レベルごとに最大マナ+1。'},town:{name:'城下町',glyph:'town',art:'TRAINING_GROUND',desc:'祭り、交易、依頼。人間のための出会い。'},casino:{name:'賽の間',glyph:'dice',art:'CASINO',desc:'10Gを賭けるか、安全に立ち去る。'},treasure:{name:'遺物庫',glyph:'chest',art:'ANCIENT_CIV',desc:'レリック2つから1つを選ぶ。'},boss:{name:'守門の審判',glyph:'crown',art:'SPEAR_AND_SHIELD',desc:'勝利で次の地域へ。第五境域で旅を踏破。'}};
// Rows are read from the start towards the gate. Each stage adds one boss row.
// "wild" draws a non-combat event from that region's pool.
const fights = ['battle','battle','battle','battle','battle'];
const gauntlet = ['elite','battle','elite','battle','elite'];
const crossroads = ['wild','merchant','town','merchant','gather'];
const vault = ['treasure','elite','gather','elite','treasure'];
const shelter = ['rest','forge','heal','rest','rune'];
export const STAGES = [
  {
    name:'第一境域', title:'灯の消えた街道', freeGathers:3, hpBonus:0, unitBonus:0,
    rows:[['gather','battle','merchant'], ['merchant','forge','battle','gather','treasure']],
    foes:['skirmish'],
    boss:{name:'街道の審判官',art:'INFKNIGHT',hp:19,units:2,
      pattern:[{name:'見定め',damage:2},{name:'踏み込み',damage:4},{name:'裁き',damage:5}]},
  },
  {
    name:'第二境域', title:'戦鼓の森', freeGathers:3, hpBonus:2, unitBonus:0,
    rows:[['merchant','gather','forge'], fights, ['rest','wild','rune','gather','rest']],
    events:['treasure','forge','casino'], foes:['skirmish','raiders'],
    boss:{name:'赤牙の族長',art:'GOBLIN_LEADER',hp:27,units:2,
      pattern:[{name:'戦鼓',spawn:1},{name:'一斉突撃',damage:6},{name:'呼び声',spawn:1,damage:3}]},
  },
  {
    name:'第三境域', title:'灰燼の書庫', freeGathers:2, hpBonus:5, unitBonus:0,
    rows:[['rune','gather','merchant'], fights, ['forge','elite','gather','treasure','elite'],shelter],
    events:['rune','observe','casino'], foes:['skirmish','mage','mage','raiders'],
    boss:{name:'焔の司書',art:'FIRE_MASTER',hp:36,units:2,
      pattern:[{name:'封印術',shield:6,damage:3},{name:'詠唱',shield:4},{name:'焼尽',damage:12}]},
  },
  {
    name:'第四境域', title:'蒼銀の封鎖門', freeGathers:2, hpBonus:8, unitBonus:1,
    rows:[['gather','treasure','forge'],fights,crossroads,vault,gauntlet,shelter],
    events:['observe','casino','forge','rune','town'], foes:['mage','raiders','skirmish'],
    boss:{name:'銀門の審判官',art:'GM5_0',hp:46,units:3,
      pattern:[{name:'封門',shield:5,damage:4},{name:'招集',spawn:2},{name:'断罪',damage:10}]},
  },
  {
    name:'第五境域', title:'黒曜の深淵', freeGathers:1, hpBonus:12, unitBonus:1,
    rows:[['merchant','forge','gather'],gauntlet,crossroads,fights,vault,
      ['wild','merchant','elite','merchant','wild'],['elite','battle','elite','battle','elite'],shelter],
    events:['rune','forge','observe','rest','casino'], foes:['raiders','mage'],
    boss:{name:'記録を閉ざす者',art:'TDE2',hp:58,units:3,
      pattern:[{name:'黒曜の壁',shield:7,damage:5},{name:'影の軍勢',spawn:2,damage:3},
        {name:'終焉の刻印',damage:13},{name:'再封印',shield:6,spawn:1}]},
  },
];
export const ENEMIES={
 skirmish:{name:'街道の斥候',art:'SOLDIER2',hp:15,units:0,pattern:[{name:'牽制',damage:3},{name:'斬撃',damage:4},{name:'突撃',damage:5}]},
 raiders:{name:'略奪者',art:'GOBLIN_RAIDER',hp:18,units:0,pattern:[{name:'略奪',damage:4},{name:'襲来',damage:5},{name:'強襲',damage:7}]},
 mage:{name:'火種の番人',art:'FIRE_MASTER',hp:20,units:0,pattern:[{name:'火矢',damage:5},{name:'防壁',shield:6},{name:'火柱',damage:8}]},
 elite:{name:'銀門の近衛',art:'M5',hp:29,units:1,pattern:[{name:'防備',shield:3},{name:'斬撃',damage:5},{name:'増援',spawn:1,damage:3}]},
};
export const UPGRADES={power:{name:'研磨',text:'モンスター：攻撃+2／体力+1。数値魔法：効果+2。'},cost:{name:'軽量化',text:'使用コスト−1（最低0）。1枚につき1回。'},ward:{name:'護符',text:'使用するたび本体の防壁+3。1枚につき1回。'}};
export const UNLOCKS=[{id:'slot7',name:'編成枠 7',price:15,requires:null},{id:'slot8',name:'編成枠 8',price:25,requires:'slot7'},{id:'slot9',name:'編成枠 9',price:40,requires:'slot8'},{id:'slot10',name:'編成枠 10',price:60,requires:'slot9'},{id:'save2',name:'持ち帰り枠 2',price:25,requires:null},{id:'relic2',name:'開始レリック枠 2',price:30,requires:null}];
