import {profileBackground} from '../../client/src/shared/profileAppearance';
import {duelLook} from '../../client/src/shared/deckLook';
import {receipt} from './seasonPass';
import {ONBOARDING_BUY,ONBOARDING_DECK,isOnboardingDeck} from '../../client/src/shared/onboarding';
import {playableCards,ownsDeck} from '../../client/src/shared/collection';
import {deckRepresentative,deckStoreForUser,sanitizeDeck,sanitizeDecks,DECK_SIZE,DECK_SLOTS,DECK_POOL} from '../../client/src/shared/cards';
import {ownedCosmetics} from '../../client/src/shared/cosmetics';
import type {Env,SessionUser} from './env';
// The free character unlock is the season's level-50 receipt.
export async function hasLumi(env:Env,id:string){
 return !!await env.DB.prepare('SELECT 1 FROM rewards WHERE user_id=? AND key=?').bind(id,receipt(49)).first();
}

/** All presets and the compatibility cache change in one atomic UPDATE. */
export async function saveUserDecks(env:Env,user:SessionUser,body:{deck?:unknown;decks?:unknown;tutorial?:unknown}){
 // Sanitizers repair legacy stored data; they must not turn malformed writes
 // into valid replacement decks. Validate the entire payload before any write.
 const validCards=(value:unknown):value is string[]=>Array.isArray(value)&&value.length===DECK_SIZE&&value.every(id=>typeof id==='string'&&DECK_POOL.includes(id));
 if(body.decks!==undefined){
  const value=body.decks as {sel?:unknown;list?:unknown}|null;
  if(!value || typeof value!=='object' || Array.isArray(value) || !Array.isArray(value.list))return null;
  const slots=value.list;
  if((slots.length!==5 && slots.length!==DECK_SLOTS) || !Number.isInteger(value.sel) || Number(value.sel)<0 || Number(value.sel)>=slots.length)return null;
  if(!slots.every(slot=>slot && typeof slot==='object' && !Array.isArray(slot) && validCards(slot.cards)))return null;
 }else if(!validCards(body.deck))return null;
 const previous=deckStoreForUser(user);
 const store=body.decks!==undefined?sanitizeDecks(body.decks):previous;
 if(body.decks!==undefined){
  const raw=body.decks as {list?:Array<{stand?:unknown;graveyard?:unknown;avatarFrame?:unknown;field?:unknown;sleeve?:unknown;furniture?:unknown;effect?:unknown;frame?:unknown;avatar?:unknown;background?:unknown;representative?:unknown}>}|null;
  const keys=['stand','graveyard','field','avatarFrame','avatar','background'] as const;
  if(raw?.list?.some((input,i)=>keys.some(key=>input[key]!==undefined && input[key]!==store.list[i][key])))return null;
  // Old clients can still edit cards/names without resetting per-deck equipment.
  store.list.forEach((slot,i)=>{
   const input=raw?.list?.[i];
   if(!input){store.list[i]=previous.list[i];return;}
   if(input.representative===undefined && previous.list[i].representative)
     slot.representative=deckRepresentative({...slot,representative:previous.list[i].representative});
   for(const key of keys)if(input[key]===undefined && previous.list[i][key]!==undefined)
     Object.assign(slot,{[key]:previous.list[i][key]});
   for(const key of ['sleeve','furniture','effect','frame'] as const)if(input[key]===undefined)slot[key]=previous.list[i][key]??'default';});
 }else store.list[store.sel]={...store.list[store.sel],cards:sanitizeDeck(body.deck)};
 const selected=store.list[store.sel];
 if(selected.representative)selected.representative=deckRepresentative(selected);
 const row=await env.DB.prepare('SELECT sleeves, starter_cards FROM users WHERE id = ?').bind(user.id).first<{sleeves:string|null;starter_cards:string|null}>();
 if(!row||store.list.some(slot=>!ownsDeck(slot.cards,playableCards(row.starter_cards))))return null;
 const owned=new Set(ownedCosmetics(row?.sleeves));
 if(store.list.some(slot=>slot.avatarFrame && slot.avatarFrame!=='silver' && !owned.has(slot.avatarFrame)))return null;
 const gear=['sleeve','furniture','stand','graveyard','effect','frame'] as const;
 if(store.list.some(slot=>gear.some(key=>!owned.has(slot[key]??'default'))))return null;
 if(store.list.some(slot=>slot.avatar==='NPC_LUMI')&&!await hasLumi(env,user.id))return null;
 const active=store.list[store.sel];
 const update=env.DB.prepare('UPDATE users SET decks = ?, deck = ?, sleeve = ?, furniture = ? WHERE id = ? AND starter_cards IS ?')
  .bind(JSON.stringify(store),active.cards.join(','),active.sleeve,active.furniture,user.id,row.starter_cards);
 if(body.tutorial===true){
  if(!isOnboardingDeck(active.cards))return null;
  const ready=await env.DB.prepare('SELECT request_id FROM collection_transactions WHERE user_id=? AND request_id=?').bind(user.id,ONBOARDING_BUY).first();
  if(!ready)return null;
  const [saved]=await env.DB.batch([update,env.DB.prepare('INSERT OR IGNORE INTO rewards(user_id,key,amount,created_at) SELECT ?,?,0,? WHERE changes()=1').bind(user.id,ONBOARDING_DECK,Date.now())]);
  if(!saved.meta.changes)return null;
 }else if(!(await update.run()).meta.changes)return null;
 return {ok:true as const,decks:store,deck:active.cards,sleeve:active.sleeve,furniture:active.furniture};
}

export function activeLook(user:SessionUser){
 const decks=deckStoreForUser(user);
 const deck=decks.list[decks.sel];
 return {...duelLook(deck),avatar:deck.avatar??user.avatar??'SEEKER_HOODED',background:deck.background??profileBackground(user.background)};
}
