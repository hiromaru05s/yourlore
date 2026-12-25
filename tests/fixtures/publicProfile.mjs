// A public player, a private account, the viewer, a first game and missing legacy snapshots.
export function profileSamples(url) {
  const {pathname:path,searchParams:q}=new URL(url);
  const names=['月しずく','Luna','ハル','アステル・シーカー・オブ・ビブリオン','白夜'];
  const deck=['STARTER_MANA','INCUBATOR_S','ANCIENT_CIV','STARTER_CHEST','FOCUS','FORESIGHT','MANA_CYCLE','STARTER_TRASH','FOCUS'];
  const ids=['DRAGON_EGG','MANA_CYCLE','ANCIENT_CIV','FORESIGHT','FOCUS'];
  const entries=names.map((display,i)=>({
    display, userId:'sample'+i, avatar:'SEEKER_HOODED',rank:i+1,mmr:1680-15*i,tier:'gm',season:'2026-12',wins:37-i,losses:18+i,
    purchases:i===1?undefined:{sampleGames:128,cards:ids.map((id,j)=>({id,games:90-j*12,rate:(90-j*12)/128}))}
  }));
  const user={...entries[2],id:'sample2',credits:3240,orange:180,exp:1680};
  if(path==='/auth/me')return {user};
  if(path==='/rank/me')return {rating:entries[2]};
  if(path==='/rank/leaderboard')return {season:'2026-12',total:5,entries};
  if(path==='/social/friends')return {friends:entries.filter(e=>e.userId!==user.id).map((e,i)=>({...e,id:e.userId,online:i<2,state:'menu'})),incoming:[],outgoing:[],challenges:[]};
  if(path==='/social/profile'){
    const id=q.get('id')||user.id;
    const e=entries.find(e=>e.userId===id)??entries[0];
    const base={id,display:e.display,avatar:e.avatar,badge:'tier:gold',self:id===user.id};
    if(id==='sample1')return {profile:{...base,private:true}};
    const at=Date.now()-33*60000;
    const decks=[deck,deck.map((c,i)=>i===8?'STARTER_TRASH':i===5?'INCUBATOR_S':c),null];
    if(id==='sample3')decks.splice(1);
    if(id==='sample4')decks.fill(null);
    if(id==='sample2')decks.fill(deck);
    const recentDecks=decks.map((cards,i)=>({cards,matchId:'m'+i,at:at-i*4200000}));
    const recent=Array.from({length:id==='sample3'?1:20},(_,i)=>({mode:'ranked',result:i===5?'draw':i%3===1?'loss':'win',at:at-i*4200000,opp:'user',turns:15}));
    const stats=id==='sample3'?{games:1,wins:1,losses:0,draws:0,winRate:1}:{games:142,wins:88,losses:52,draws:2,winRate:88/142};
    if(base.self){
      base.h2h=[{oppId:'sample0',oppName:names[0],games:9,wins:5,losses:3}];
      Object.assign(stats,{games:110,wins:63,losses:47,draws:0,winRate:63/110});
    }
    return {profile:{...base,created_at:1,tier:e.tier,rank:e.rank,mmr:e.mmr,recent,ranked:{...stats,recentDecks,purchases:id==='sample3'?{sampleGames:0,cards:[]}:e.purchases}}};
  }
  if(path==='/rewards/tutorial')return {offered:true,keys:[]};
  if(path==='/expedition/save')return null;
  return {ok:true,country:'JP',items:[],incoming:[],outgoing:[],friends:[],challenges:[],keys:[],dailies:[],bot:{}};
}
