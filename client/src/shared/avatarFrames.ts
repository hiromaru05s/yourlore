import type {Pool} from './products';

// Stable reward IDs are distinct from card edges and from the free silver frame.
function frame<const T extends string>(key:T,pool:Pool,shape:'octagon'|'circle'|'unique',
 ja:string,en:string,ko:string,animated=false) {
 const base='/cosmetics/avatar-frames/'+key;
 const ext=pool==='event'||shape==='unique'?'.webp':'.svg';
 return {id:`avatar:${key}` as const,pool,shape,ja,en,ko,animated,url:base+ext,
  still:base+(animated?'-still':'')+ext,
  // Reference box widths on the 156px portrait ring. Never scale the character.
  width:key==='unique-01'?210:ext==='.webp'?184:156};
}
export const FRAME_REWARDS=[
 frame('basic-01','basic','octagon','墨金','Ink Gold','먹빛 금'),
 frame('basic-02','basic','octagon','青磁','Celadon','청자'),
 frame('basic-03','basic','octagon','薄紅','Blush','연홍'),
 frame('basic-04','basic','octagon','夜藍','Indigo Night','밤빛 남색'),
 frame('octagon-01','permanent','octagon','白磁','Porcelain','백자'),
 frame('octagon-02','permanent','octagon','深碧','Deep Jade','심벽'),
 frame('octagon-03','permanent','octagon','葡萄酒','Burgundy','포도주'),
 frame('octagon-04','permanent','octagon','藤霞','Wisteria Haze','등꽃 안개'),
 frame('octagon-05','permanent','octagon','真鍮','Brass','황동'),
 frame('octagon-06','permanent','octagon','黒曜','Obsidian','흑요'),
 frame('circle-01','permanent','circle','月蝕','Eclipse','월식'),
 frame('circle-02','permanent','circle','真珠母','Mother of Pearl','자개'),
 frame('circle-03','permanent','circle','常磐','Evergreen','상록'),
 frame('circle-04','permanent','circle','暁銅','Dawn Copper','새벽빛 구리'),
 frame('circle-05','permanent','circle','星図','Star Chart','성도'),
 frame('circle-06','permanent','circle','薄氷','Thin Ice','살얼음'),
 frame('circle-07','permanent','circle','残照','Afterglow','잔광',true),
 frame('circle-08','permanent','circle','極光','Aurora','극광',true),
 frame('unique-01','permanent','unique','月の交差','Crossing Moons','달의 교차',true),
 frame('unique-02','permanent','unique','双峰','Twin Peaks','쌍봉',true),
 frame('event01-01','event','octagon','白夜','White Night','백야'),
 frame('event01-02','event','circle','月白','Moon White','월백'),
 frame('event01-03','event','circle','暁環','Dawn Halo','새벽의 고리',true),
 frame('event01-04','event','unique','金の彗星','Golden Comet','황금 혜성',true),
];
export type FrameReward=typeof FRAME_REWARDS[number];
export const avatarFrames=['silver',...FRAME_REWARDS.map(f=>f.id)] as const;
export const frameReward=(id:unknown)=>FRAME_REWARDS.find(f=>f.id===id);
export const isFrameReward=(id:unknown):id is FrameReward['id']=>!!frameReward(id);
export const framesFor=(pool:Pool)=>FRAME_REWARDS.filter(f=>f.pool===pool);
