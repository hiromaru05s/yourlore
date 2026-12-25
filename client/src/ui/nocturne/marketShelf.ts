import { cardName, esc, getLang } from "../../i18n";
import { loungeText as l } from "../loungeText";
import {
  GACHA_PRICE,
  STARTER_PRICE,
  MOTION_PRICE,
  STARTER_SHOP_TARGET as target,
  motionKey,
  baseId,
  type CollectionState,
} from "../../shared/collection";
import { STARTERS, DB } from "../../shared/cards";
import { GACHA_THEMES, gachaArt } from "../../shared/gachaCosmetics";
import { cosmetic, AVAILABLE_GACHA_COSMETICS } from "../../shared/cosmetics";
import { artUrl } from "../cardArt";
import { dial } from "./dial";
import { openShopBoardPreview } from "../shopBoardPreview";
import "./marketShelf.css";

export const starter = (id: string) => ({
  ...(STARTERS[baseId(id)] ?? DB[baseId(id)]),
  animated: id !== baseId(id),
  uid: "market-" + id,
});
const art = (id: string) => artUrl.full(baseId(id));
const name = (id: string) => esc(cardName(starter(id)));
const motionLabel = () => l("動く版", "Animated", "움직이는 카드");
const price = (n: number) =>
  `<span class="shelfCost"><img src="/art/lounge/icons/shard-blue.svg" alt="${l("ブルー", "Blue", "블루")}">${n.toLocaleString()}</span>`;
const clock = () =>
  `<span class="timer">◷　${l("更新まで", "Refresh", "갱신")} <b data-market-clock></b></span>`;
const complete = () => l("コンプリート", "Complete", "수집 완료");
const sold = () => l("完売", "Sold out", "품절");
function entries(stock: CollectionState) {
  return [stock.dailyShop, stock.motionShop].flatMap((day, i) =>
    !day || day.complete
      ? []
      : day.cards.map((key) => {
          const owned = (i ? stock.animated : stock.starterCards)?.[key] ?? 0;
          return {
            id: i ? motionKey(key) : key,
            motion: !!i,
            owned,
            price: i ? MOTION_PRICE : STARTER_PRICE,
            left: Math.max(
              0,
              Math.min(day.remaining[key] ?? 0, target - owned),
            ),
          };
        }),
  );
}
type Item = ReturnType<typeof entries>[number];
const tile = (
  p: Item,
) => `<button class="stockTile dailyItem" data-go="card:${p.id}" style="--bg:url(${art(p.id)})">
 <span class="n">${p.owned}<em> / ${target}</em></span>${p.motion ? ' <span class="var">✧ ' + motionLabel() + "</span>" : p.owned === target - 1 ? '<span class="var last">' + l("あと1枚", "1 left", "1장 남음") + "</span>" : ""}
 <strong>${name(p.id)}</strong><span class="quote">${p.left ? price(p.price) : p.owned >= target ? complete() : sold()}<small>${p.left ? l("残り " + p.left + " 枚", p.left + " left", p.left + "장 남음") : ""}</small></span></button>`;

function daily(items: Item[]) {
  return `<div class="dailyShelf"><div class="banner"><div class="origins">
 <div class="topkit">${dial(90)}<div class="prop"><img src="/art/brand/lore-icon-twin-moons.png" alt=""></div></div>
 <div class="pitch"><span class="eyebrow">ORIGIN　/　BASIC PACK</span>
 <h1>${l("始まりの記録", "First Records", "시작의 기록")}</h1><p>${l("基本パック　・　1パック 1点", "Basic pack · 1 reward", "기본 팩 · 1팩 1개")}</p>
 <button class="action" data-go="gacha">${l("基本ガチャへ", "Basic draw", "기본 뽑기")}　${price(GACHA_PRICE)}</button>
 <button class="quiet" data-go="gallery">${l("外観を見る", "Gallery", "외형 보기")}　›</button></div></div>
 <div class="features"><button class="event" data-go="seekers"><small>ATTUNE　/　${l("準備中", "Coming soon", "준비 중")}</small>
 <strong>${l("シーカーの誓い", "Seeker’s Oath", "시커의 맹세")}</strong><span>${l("アチューン", "Attune", "어튠")}　→</span></button>
 <button class="pass" data-go="pass"><small>SEASON PASS</small><strong>${l("星降る書庫", "Starlit Archive", "별이 내리는 서고")}</strong><span>${l("報酬を見る", "Rewards", "보상 보기")}　→</span></button></div></div>
 <div class="dailyTitle"><h2>${l("本日のスターター", "Daily starters", "오늘의 스타터")}</h2><small>DAILY SELECTION</small>${clock()}<button data-go="starter">${l("所持数で絞り込む", "Filter by ownership", "보유 수량별 보기")}　›</button></div>
 <div class="dailyRow">${items.map(tile).join("") || "<strong>" + complete() + "</strong>"}</div></div>`;
}

export function marketShelf() {
  let filter = 0,
    sort = 0,
    count = 1,
    key = "",
    series = 0,
    part = 1;
  let closePreview: (() => void) | undefined;
  function ledger(items: Item[], balance: number) {
    const pool = items.filter(
      (p) => [true, !p.motion, p.motion, !p.owned][filter],
    );
    if (sort)
      pool.sort((a, b) => (sort === 1 ? b.owned - a.owned : a.owned - b.owned));
    if (!pool.some((p) => p.id === key)) {
      key = pool[0]?.id ?? "";
      count = 1;
    }
    const p = pool.find((item) => item.id === key);
    const data = `<aside><div class="railhead"><h2>${l("本日の入荷", "Today", "오늘의 입고")}</h2>${clock()}</div>
   <div class="filters">${[l("すべて", "All", "전체"), l("通常版", "Standard", "일반"), motionLabel(), l("未所持", "Missing", "미보유")].map((label, i) => `<button aria-pressed="${filter === i}" data-go="filter:${i}" class="${filter === i ? "selected" : ""}">${label}</button>`).join("")}</div>
   <button class="sort" data-go="sort">⇅　${[l("入荷順", "Default", "기본순"), l("完成に近い順", "Most owned", "보유량 높은 순"), l("所持が少ない順", "Least owned", "보유량 낮은 순")][sort]}<span>${pool.length}</span></button>
   <div class="entries">${pool.map((q) => `<button data-go="pick:${q.id}" class="${p === q ? "active" : ""}"><img alt="" src="${art(q.id)}"><span class="entryText"><strong>${name(q.id)}</strong><small>${q.motion ? "✧ " + motionLabel() : l("通常版", "Standard", "일반")}　·　${q.owned}/${target}</small></span>${q.left ? price(q.price) : sold()}</button>`).join("")}</div></aside>`;
    if (!p)
      return `<div class="ledger">${data}<p class="none">${items.length ? l("該当する商品がありません", "No matches", "해당 상품 없음") : complete()}</p></div>`;
    count = Math.max(1, Math.min(count, p.left));
    const total = count * p.price;
    return `<div class="ledger" style="--art:url(${art(p.id)})">${data}
   <button class="display" data-go="zoom:${p.id}">${dial(100)}<div class="livecard"></div><span>＋　${l("カード詳細", "Details", "카드 상세")}</span></button>
   <div class="sideInfo"><small class="eyebrow">${p.motion ? "ANIMATED" : "STANDARD"}</small><h1>${name(p.id)}</h1>
   <div class="progress"><span>${l("所持", "Owned", "보유")}　<b>${p.owned}</b> / ${target}</span><strong>${p.owned >= target ? complete() : l("あと " + (target - p.owned) + " 枚", target - p.owned + " to go", target - p.owned + "장 남음")}</strong></div>
   <div class="ticks">${Array.from({ length: target }, (_, i) => `<i class="${i < p.owned ? "filled" : i < p.owned + count && p.left ? "next" : ""}"></i>`).join("")}</div>
   <p class="sub">${l("本日の残り", "Remaining today", "오늘 남은 수량")}　${p.left}</p>
   <div class="qty"><small>${l("購入枚数", "Quantity", "구매 수량")}</small><button data-go="minus" ${count <= 1 ? "disabled" : ""}>−</button><b>${p.left ? count : 0}</b><button data-go="plus" ${count >= p.left ? "disabled" : ""}>＋</button></div>
   <button class="action" data-go="order:${p.id}:${count}" ${!p.left || total > balance ? "disabled" : ""}>${!p.left ? sold() : l("購入へ", "Review", "구매하기") + "　" + price(total)}</button>
   <span class="sub">${!p.left ? "" : (total > balance ? l("不足", "Short by", "부족") : l("購入後の残高", "Balance after", "구매 후 잔액")) + "　" + price(Math.abs(balance - total))}</span>
   <button class="alternate" data-go="gacha"><small>${l("基本パック", "Basic pack", "기본 팩")}　${price(GACHA_PRICE)}</small><b>${l("ランダムで 1点", "1 random reward", "무작위 1개")}　→</b></button></div></div>`;
  }

  function gallery(stock: CollectionState) {
    const theme = GACHA_THEMES[series],
      lang = getLang();
    const owned = (kind: string) =>
      stock.cosmetics?.includes(kind + ":gacha-" + theme.key);
    const labels = [
      l("カードスリーブ", "Sleeve", "슬리브"),
      l("デッキスタンド", "Deck stand", "덱 받침"),
      l("墓地", "Graveyard", "묘지"),
      l("バトルフィールド", "Battlefield", "전장"),
    ];
    const sleeveInPool = AVAILABLE_GACHA_COSMETICS.some(
      (item) => item.id === "sleeve:gacha-" + theme.key,
    );
    const held = [owned("sleeve"), owned("furniture"), owned("furniture")];
    return `<section class="theGallery g${series}" style="--fabric:url(${gachaArt(theme.variant)})">
   <div class="collectionHead"><span class="eyebrow">SERIES　0${series + 1}　 /　0${GACHA_THEMES.length}</span>
   <h1>${theme[lang]}</h1><p>${l("シリーズ所持", "Owned", "보유")}　${Number(sleeveInPool && !!held[0]) + Number(!!held[1])} / ${sleeveInPool ? 2 : 1}　·　${l("台と墓地はセット", "Stand & graveyard paired", "받침과 묘지는 세트")}</p>
   <div class="partList">${labels.map((label, i) => `<button data-go="part:${i}" ${i === 3 || (i === 0 && !sleeveInPool) ? "disabled" : ""} class="${part === i ? "current" : ""}"><b>0${i + 1}</b><span>${label}</span><small>${i === 3 ? l("準備中", "Coming soon", "준비 중") : !i && !sleeveInPool ? l("展示のみ", "Display only", "전시 전용") : held[i] ? l("所持済み", "Owned", "보유 중") : l("基本ガチャ", "Basic draw", "기본 뽑기")}</small></button>`).join("")}</div>
   <button class="action" data-go="accessories">${l("カードフレーム一覧", "Card frames", "카드 프레임")}　→</button></div>
   <div class="exhibit">${dial(80)}<div class="caseStage"><div class="caseBack"></div><div class="caseFront"></div></div>
   <button class="try" data-go="try">${l("対戦盤面で試着", "Preview on board", "전장에서 보기")}</button></div>
   <div class="setList"><small>EXHIBITION</small>${GACHA_THEMES.map((item, i) => `<button class="${i === series ? "chosen" : ""}" data-go="series:${i}" style="--surface:url(${gachaArt(item.variant)})"><span>${item[lang]}</span></button>`).join("")}</div></section>`;
  }
  function handle(action: string, id: string) {
    switch (action) {
      case "filter":
        filter = Number(id);
        count = 1;
        break;
      case "sort":
        sort = (sort + 1) % 3;
        break;
      case "pick":
        key = id;
        count = 1;
        break;
      case "minus":
        count--;
        break;
      case "plus":
        count++;
        break;
      case "series":
        series = Number(id);
        part = 1;
        break;
      case "part":
      case "try": {
        if (action === "part") part = Number(id);
        const item = cosmetic(
          (part ? "furniture" : "sleeve") +
            ":gacha-" +
            GACHA_THEMES[series].key,
        );
        if (item) {
          closePreview?.();
          closePreview = openShopBoardPreview(
            item,
            action === "try"
              ? "all"
              : part === 1
                ? "deck"
                : part === 2
                  ? "grave"
                  : "all",
          );
        }
        break;
      }
      default:
        return false;
    }
    return true;
  }
  return {
    handle,
    get key() {
      return key;
    },
    destroy: () => closePreview?.(),
    render: (page: string, stock: CollectionState, balance: number) =>
      `<section class="marketShelf"><div class="store">${page === "gallery" ? gallery(stock) : page === "starter" ? ledger(entries(stock), balance) : daily(entries(stock))}</div></section>`,
  };
}
