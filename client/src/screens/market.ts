import type { App, Screen } from "../router";
import { mountShop, type ShopCategory } from "./shop";
import { api } from "../net/api";
import { cardName, esc, onLangChange } from "../i18n";
import { loungeText as l } from "../ui/loungeText";
import { icon } from "../../expedition/client/icons.mjs";
import { wallet } from "../ui/designSystem";
import { DB, STARTERS } from "../shared/cards";
import {
  GACHA_PRICE,baseId,MOTION_PRICE,motionKey,
  STARTER_PRICE,
  STARTER_SHOP_TARGET,
  type CollectionState,
} from "../shared/collection";
import { DAILY_STARTER_LIMIT } from "../shared/dailyStarterShop";
import { GOLDFAULT_FURNITURE_ART } from "../shared/goldfaultCosmetics";
import type { SeasonState } from "../shared/seasonPass";
import { pendingPurchase, purchaseCollection } from "../ui/collectionPurchase";
import { artUrl } from "../ui/cardArt";
import { cardEl } from "../ui/cardView";
import {
  passProgress,
  passTabs,
  xpResult,
  type PassTab,
} from "../ui/seasonProgress";
import {
  art as passArt,
  passOffer,
  passSummary,
  passAction,
  bindTrack,
} from "../ui/marketPass";
import "../styles/market.css";
import "../styles/seasonProgress.css";

const btn = (go: string, body: string, cls = "", attrs = "") =>
  `<button type="button" data-go="${go}" class="${cls}" ${cls.includes("primary") ? 'data-variant="primary"' : ""} ${attrs}>${body}</button>`;
const img = (src: string, cls = "") =>
  `<img class="${cls}" src="${src}" alt="" draggable="false">`;
const tile = (
  action: string,
  cls: string,
  visual: string,
  label: string,
  title: string,
  price: string,
) =>
  btn(
    action,
    `<span class="visual">${visual}</span><span class="tiletext"><small>${label}</small><b>${title}</b></span><span class="price">${price}</span>`,
    "tile " + cls,
  );
const motionLabel=()=>l('動く版','Animated','움직이는 카드');
const unitPrice=(id:string)=>id===baseId(id)?STARTER_PRICE:MOTION_PRICE;
const starter = (id: string) => ({
  ...(STARTERS[baseId(id)] ?? DB[baseId(id)]),
  animated:id!==baseId(id),
  uid: "market-" + id,
});
const pack =
  () => `<span class="bag jade"><span class="print">${img(artUrl.sm("HALF_ELF"), "cover")}${img("/art/brand/lore-logo-transparent.webp", "mark")}
 <span class="edition">ORIGINS</span><strong>${l("森の記憶", "Forest Memories", "숲의 기억")}</strong></span>
 <span class="sheen"></span><i class="seam"></i><i class="seam lower"></i></span>`;
const coming = () => l("準備中", "Coming soon", "준비 중");
const gacha = () => l("基本ガチャ", "Basic draw", "기본 뽑기");
const character = () => l("キャラガチャ", "Seekers", "캐릭터 뽑기");
const frames = () => l("装飾", "Accessories", "장식");
const market = () => l("本日の市", "Market", "오늘의 시장");
const season = () => l("シーズンパス", "Season pass", "시즌 패스");
const close = () => btn("cancel", l("閉じる", "Close", "닫기"), "lds-button");
const main = (go: string, label: string) =>
  btn(go, label, "lds-button primary");
const noel = "/art/market/noel.webp";

export function mountMarket(app: App, fromHome = false, starterId?:string): Screen {
  let requested=starterId;
  const uid = app.user!.id,
    life = new AbortController();
  const root = document.createElement("div");
  root.id = "marketRoot";
  root.className = "lore-design";
  // Public artwork is served from the site root, including in standalone builds.
  root.style.setProperty("--market-haven", 'url("/art/cards/ELF_HAVEN.webp")');
  root.style.setProperty("--market-season", `url("${passArt}")`);
  root.innerHTML =
    '<main id="marketStage"></main><dialog id="marketDialog" class="lds-dialog"></dialog>';
  app.root.append(root);
  const stage = root.querySelector("main")!,
    sheet = root.querySelector("dialog")!;
  let pass: SeasonState | undefined,
    stock: CollectionState | undefined,
    inPass = fromHome,
    progressPage = fromHome,
    busy = false,
    loading = false,
    failed = false;
  let category: ShopCategory | undefined;
  let catalog: Screen | undefined;
  const balances = () => `<div class="wallet">${btn("wallet", wallet(app.user!.credits, "blue"), "balance")}${btn("wallet", wallet(app.user!.orange ?? 0, "orange"), "balance")}</div>`;
  let passTab: PassTab = "rewards";
  let paidQuests = false;
  let deadline = Infinity,
    selectedDay = "",
    revision = 0;
  const live = () => !life.signal.aborted && app.user?.id === uid;
  const modal = (title: string, body: string, footer = close()) => {
    sheet.innerHTML = `<div class="inside lds-surface"><h2>${esc(title)}</h2>${body}<div class="buttons">${footer}</div></div>`;
    sheet.setAttribute("aria-label", title);
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    sheet.querySelector("button")?.focus({ preventScroll: true });
  };
  const sync = (credits: number, orange: number) => {
    if (!live()) return;
    Object.assign(app.user!, { credits, orange });
    document.dispatchEvent(new Event("lore:user"));
  };
  let showMotion=false;
  function daily() {
    const daily = showMotion?stock?.motionShop:stock?.dailyShop;
    if (!daily || !stock) return "";
    const owned = showMotion?stock.animated??{}:stock.starterCards;
    if(daily.complete)return '<strong style="grid-column:1/-1;text-align:center">'+l("コンプリート","Complete","수집 완료")+'</strong>';
    return daily.cards
      .map((id) => {
        const price =
          owned[id] >= STARTER_SHOP_TARGET
            ? l("コンプリート", "Complete", "수집 완료")
            : daily.remaining[id] === 0
              ? l("売り切れ", "Sold out", "품절")
              : wallet(showMotion?MOTION_PRICE:STARTER_PRICE, "blue");
        return tile(
          "card:" + (showMotion?motionKey(id):id),
          "dailyItem",
          img(artUrl.full(id)),
          "",
          esc(cardName(starter(id))),
          price,
        );
      })
      .join("");
  }
  function bazaar() {
    return `<section class="bazaar"><div class="rule"><h2>${l("注目のアイテム", "Featured items", "추천 상품")}</h2><small>FEATURED</small></div>
    <div class="featured">
    ${btn("pass", passSummary(), "tile seasonTile")}
    ${tile("seekers", "feature", img(noel), character(), l("シーカーの誓い", "Seeker’s Oath", "시커의 맹세"), coming())}
    ${tile("gacha", "leaf", pack(), gacha(), l("森の記憶", "Forest Memories", "숲의 기억"), wallet(GACHA_PRICE, "blue"))}
    ${tile("gold", "gild", img(GOLDFAULT_FURNITURE_ART, "marketGold"), l("デッキ置き場＆墓地", "Deck holder & graveyard", "덱 받침 & 묘지"), l("金脈の黒曜", "Goldfault", "금맥의 흑요석"), gacha())}
    </div><div class="rule"><h2>${showMotion?l("動くスターター","Animated starters","움직이는 스타터"):l("本日のスターター", "Daily starters", "오늘의 스타터")}</h2>${btn("edition",showMotion?l("通常版へ","Standard","일반 카드"):motionLabel()+" ›","editionToggle")}<span>${l("各" + DAILY_STARTER_LIMIT + "枚まで", "Up to 2 each", "각 2장까지")}</span></div>
    <div class="daily">${daily()}</div></section>`;
  }
  function paint() {
    const switching =
      stage.classList.contains("progressStage") !== progressPage;
    const left = switching
      ? undefined
      : stage.querySelector(".trackScroll,.scrollx")?.scrollLeft;
    stage.classList.toggle("progressStage", progressPage);
    const tab = (go: string, label: string, active = false) =>
      btn(go, label, "tab", `aria-pressed="${active}"`);
    const focus = (document.activeElement as HTMLElement)?.dataset.go;
    const shop = l("ショップ", "Shop", "상점");
    catalog?.destroy?.();
    catalog = undefined;
    const retry = failed
      ? main("retry", l("再読み込み", "Retry", "다시 시도"))
      : "";
    const view = category ? '<section class="marketPanel"></section>' :
      pass && (inPass || stock)
        ? inPass
          ? progressPage
            ? passProgress(pass, passTab, paidQuests)
            : passOffer(pass)
          : bazaar()
        : `<div class="marketLoading" role="status">${failed ? l("市の情報を取得できませんでした。", "Could not load market data.", "시장 정보를 불러오지 못했습니다.") : l("読み込み中…", "Loading…", "불러오는 중…")}${retry}</div>`;
    stage.innerHTML = progressPage
      ? `<header>${btn("back", icon("back") + "<b>" + season() + "</b>", "back", 'aria-label="HOME"')}${balances()}</header>
    ${view}${pass && failed ? "<footer>" + retry + "</footer>" : ""}`
      : `<header>${btn("back", icon("back") + "<b>" + shop + "</b>", "back", `aria-label="${inPass ? (fromHome ? season() : market()) : "HOME"}"`)}
    <nav class="lds-tabs" aria-label="${shop}">${tab("market", market(), !inPass && !category)}${tab("pass", season(), inPass)}
    ${tab("seekers", character())}${tab("gacha", gacha(), category === "gacha")}${tab("starter", l("スターター", "Starters", "스타터"), category === "starter")}${tab("accessories", frames(), category === "accessories")}</nav>
    ${balances()}</header>
    ${view}
    <footer>${btn("help", icon("help"), "", 'aria-label="' + l("ヘルプ", "Help", "도움말") + '"')}
    ${!category && pendingPurchase(uid) ? btn("gacha", l("購入結果を確認", "Check purchase", "구매 결과 확인")) : ""}
    <div class="spacer"></div>${!category && pass && stock ? retry : ""}${btn("history", icon("journal") + l("取引履歴", "History", "거래 내역"))}</footer>`;
    if (category) {
      catalog = mountShop(app, { category }, stage.querySelector<HTMLElement>(".marketPanel")!);
    }
    if (inPass && !progressPage) bindTrack(root, left);
    const rail = stage.querySelector<HTMLElement>(".scrollx"),
      current = rail?.querySelector<HTMLElement>(".now");
    if (rail && current) {
      const jump = stage.querySelector<HTMLSelectElement>(".levelJump")!;
      const center = (el: HTMLElement) =>
        el.offsetLeft - (rail.clientWidth - el.clientWidth) / 2;
      rail.scrollLeft = left ?? center(current);
      jump.onchange = () => {
        const column = rail.children[Number(jump.value) - 1] as HTMLElement;
        if (column) rail.scrollLeft = center(column);
        jump.value = "";
      };
    }
    if (focus && !sheet.open)
      stage
        .querySelector<HTMLElement>('[data-go="' + CSS.escape(focus) + '"]')
        ?.focus({ preventScroll: true });
    stage
      .querySelector("[aria-pressed=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  async function refresh() {
    if (!live() || category || busy || loading) return;
    loading = true;
    const version = revision;
    try {
      if (progressPage) {
        const state = await api.seasonPass();
        if (!live() || version !== revision) return;
        pass = state;
        deadline =
          performance.now() + Math.max(0, state.resetsAt - state.serverNow);
        failed = false;
        sync(state.credits, state.orange);
        return;
      }
      const [collection, seasonData] = await Promise.all([
        api.collection(),
        api.seasonPass(),
      ]);
      if (!live() || version !== revision) return;
      const d = collection.dailyShop;
      if (!d) throw Error("missing shop");
      if (selectedDay && selectedDay !== d.day) {
        sheet.close();
        selectedDay = "";
      }
      deadline = performance.now() + Math.max(0, d.resetsAt - d.serverNow);
      stock = collection;
      app.user!.starterCards=collection.starterCards;app.user!.animated=collection.animated;
      pass = seasonData;
      failed = false;
      sync(collection.credits, pass.orange);
    } catch {
      if (version !== revision) return;
      deadline = performance.now() + 30000;
      failed = true;
      if (stock?.dailyShop && stock.dailyShop.resetsAt <= Date.now())
        stock = undefined;
    } finally {
      loading = false;
      if (live() && !category) {
        paint();
        if(requested && stock && !failed){
          const id=requested;
          requested=undefined;
          detail(id);
        }
        if (version !== revision && !stock) void refresh();
      }
    }
  }
  async function claim(id: number | "all") {
    revision++;
    const result = await api.claimSeason(uid, id);
    if (!live()) return [];
    pass = result;
    deadline =
      performance.now() + Math.max(0, result.resetsAt - result.serverNow);
    sync(result.credits, result.orange);
    paint();
    return result.granted;
  }
  function detail(id: string) {
    const key=baseId(id),motion=key!==id;
    const day = motion?stock?.motionShop:stock?.dailyShop;
    if (!stock || !day?.cards.includes(key)) return;
    const card = starter(id),
      owned = motion?stock.animated?.[key]??0:stock.starterCards[key],
      left = day.remaining[key];
    const max = Math.min(
      left,
      STARTER_SHOP_TARGET - owned,
      Math.floor(app.user!.credits / unitPrice(id)),
    );
    selectedDay = day.day;
    modal(
      (motion?motionLabel()+" · ":"")+cardName(card),
      `<div class="marketCard"></div><p>${l("所持", "Owned", "보유")} ${owned}　${l("本日の残り", "Remaining", "오늘 남은 수량")} ${left}/${DAILY_STARTER_LIMIT}</p>
      ${max < 1 && left && owned < STARTER_SHOP_TARGET ? l("ブルーシャード不足", "Not enough Blue Shards", "블루 샤드 부족") : ""}`,
      close() +
        Array.from({ length: Math.max(0, max) }, (_, i) =>
          main(
            "confirm:" + id + ":" + (i + 1),
            "× " + (i + 1) + " " + wallet(unitPrice(id) * (i + 1), "blue"),
          ),
        ).join(""),
    );
    sheet.querySelector(".marketCard")!.append(cardEl(card, { size: "mkt" }));
  }
  async function buy(id: string, count: number) {
    if (
      !selectedDay ||
      selectedDay !== stock?.dailyShop?.day ||
      performance.now() >= deadline
    ) {
      sheet.close();
      deadline = 0;
      return;
    }
    revision++;
    const result = await purchaseCollection(uid, {
      kind: "buy",
      id,
      count,
      shopDay: selectedDay,
    });
    if (!live()) return;
    stock = result;
    const held=id===baseId(id)?result.starterCards[id]:result.animated?.[baseId(id)]??0;
    Object.assign(app.user!, {
      starterCards: result.starterCards,animated:result.animated,
      effects: result.effects,
    });
    sync(result.credits, pass?.orange ?? app.user!.orange ?? 0);
    paint();
    modal(
      l("購入しました", "Purchased", "구매 완료"),
      `<p>${baseId(id)!==id?motionLabel()+" · ":""}${esc(cardName(starter(id)))} × ${count}</p><p>${l("所持","Owned","보유")} ${held}　${l("残り","Need","남은 수량")} ${Math.max(0,STARTER_SHOP_TARGET-held)}</p>`,
      close()+main("archive",l("コレクションへ","Collection","컬렉션으로")),
    );
  }
  async function handle(go: string) {
    if (!live() || busy || stage.querySelector('.marketCatalog[aria-busy="true"]')) return;
    const [action, id, n] = go.split(":");
    if(action==="edition"){showMotion=!showMotion;paint();return;}
    if(action==="archive")return app.collection();
    if (action === "cancel") {
      selectedDay = "";
      return sheet.close();
    }
    if (action === "passLane" && progressPage && passTab !== "rewards") {
      paidQuests = id === "paid";
      paint();
      return;
    }
    if (action === "passTab" && progressPage && pass) {
      const next = passTabs.find((k) => k === id);
      if (!next) return;
      sheet.close();
      passTab = next;
      paint();
      stage
        .querySelector<HTMLElement>(".qtabs [aria-pressed=true]")
        ?.focus({ preventScroll: true });
      return;
    }
    if (action === "back" && (!inPass || progressPage)) return starterId?app.collection():app.home();
    if (action === "back" && fromHome && inPass) {
      progressPage = true;
      paint();
      void refresh();
      return;
    }
    if (action === "offer") {
      sheet.close();
      progressPage = false;
      inPass = true;
      paint();
      if (!stock) void refresh();
      return;
    }
    if (["back", "market", "pass"].includes(action)) {
      const leavingCatalog = !!category;
      category = undefined;
      inPass = action === "pass";
      if (leavingCatalog) stock = undefined;
      paint();
      if (leavingCatalog) void refresh();
      return;
    }
    if (action === "retry") return refresh();
    if (
      action === "gacha" ||
      action === "starter" ||
      action === "accessories"
    ) {
      sheet.close();
      if (category === action) return;
      revision++;
      category = action;
      inPass = false;
      paint();
      return;
    }
    if (action === "seekers")
      return modal(
        l("シーカーの誓い", "Seeker’s Oath", "시커의 맹세"),
        img(noel, "marketInfo") +
          "<p>" +
          character() +
          " · " +
          coming() +
          "</p>",
      );
    if (action === "gold")
      return modal(
        l("金脈の黒曜", "Goldfault", "금맥의 흑요석"),
        img(GOLDFAULT_FURNITURE_ART, "marketInfo") +
          "<p>" +
          l(
            "基本ガチャに含まれるデッキ置き場＆墓地です。",
            "Deck holder and graveyard available in the basic draw.",
            "기본 뽑기에 포함된 덱 받침과 묘지입니다.",
          ) +
          "</p>",
        close() + main("gacha", gacha()),
      );
    if (action === "wallet" || action === "help")
      return modal(
        market(),
        "<p>" +
          l(
            "ブルーシャードはスターター、基本ガチャ、カードフレームに使えます。毎日0時（日本時間）にスターターが入れ替わります。オレンジシャードは無料パスで獲得できます。オレンジでの購入は準備中です。",
            "Spend Blue Shards on starters, basic draws or frames. Starters rotate at midnight JST. Earn Orange Shards in the free pass. Orange spending is coming soon.",
            "블루 샤드는 스타터, 기본 뽑기, 카드 프레임에 사용합니다. 매일 0시(KST)에 스타터가 바뀝니다. 무료 패스에서 오렌지 샤드를 획득할 수 있으며 사용처는 준비 중입니다.",
          ) +
          "</p>",
      );
    if (action === "card") return detail(id);
    if (action === "confirm")
      return modal(
        l("購入を確定しますか？", "Confirm purchase?", "구매하시겠습니까?"),
        `<p>${baseId(id)!==id?motionLabel()+" · ":""}${esc(cardName(starter(id)))} × ${n}</p>${wallet(Number(n) * unitPrice(id), "blue")}`,
        close() + main("buy:" + id + ":" + n, l("購入する", "Buy", "구매하기")),
      );
    busy = true;
    try {
      if (
        action === "passXP" &&
        pass &&
        progressPage &&
        passTab !== "rewards"
      ) {
        const before = pass,
          group = before.quests[passTab],
          items = paidQuests ? group.paidItems : group.items;
        const which =
          id === "all" ? "all" : items.find((q) => q.kind === id)?.kind;
        if (!which) return;
        revision++;
        const result = await api.claimPassXP(uid, passTab, group.start, which, paidQuests);
        if (!live()) return;
        pass = result;
        deadline =
          performance.now() + Math.max(0, result.resetsAt - result.serverNow);
        sync(result.credits, result.orange);
        paint();
        const receipt = xpResult(before, result);
        modal(
          receipt.title,
          receipt.body,
          close() +
            main(
              "passTab:rewards",
              l("報酬を見る", "View rewards", "보상 보기"),
            ),
        );
        return;
      }
      if (action === "history") {
        const { receipts } = await api.collectionHistory();
        if (live())
          modal(
            l("取引履歴", "Transaction history", "거래 내역"),
            receipts
              .map(
                (r) =>r.kind==="scrap"?
                  `<p>${esc(new Date(r.createdAt).toLocaleString())} · ${l("分解","Dismantle","분해")} +${wallet(r.refund,"blue")}<br>${r.lines?.map(({key,count})=>(key!==baseId(key)?motionLabel()+" · ":"")+esc(cardName(starter(key)))+" × "+count).join("<br>")}</p>`:
                  `<p>${esc(new Date(r.createdAt).toLocaleDateString())} · ${r.animated?motionLabel()+" · ":""}${r.kind === "buy" ? esc(cardName(starter(r.rewards[0].id))) : gacha()} × ${r.rewards.length}　${wallet(r.cost, "blue")}</p>`,
              )
              .join("") ||
              l(
                "まだ履歴がありません。",
                "No purchases yet.",
                "구매 내역이 없습니다.",
              ),
          );
      }
      if (action === "buy") await buy(id, Number(n));
      if (action === "bp" && pass)
        await passAction(go, pass, { root, btn, modal, claim }, progressPage);
    } catch (e) {
      if (live()) {
        modal(
          l(
            "結果を確認できませんでした",
            "Could not verify result",
            "결과를 확인할 수 없습니다",
          ),
          "<p>" + esc((e as Error).message) + "</p>",
          close() +
            (pendingPurchase(uid)
              ? main(
                  "gacha",
                  l("購入結果を確認", "Check purchase", "구매 결과 확인"),
                )
              : ""),
        );
        deadline = 0;
      }
    } finally {
      busy = false;
    }
  }
  const opts = { signal: life.signal };
  document.addEventListener("lore:user", () => {
    if (live() && category) {
      const walletBar = stage.querySelector(".wallet");
      if (walletBar) walletBar.outerHTML = balances();
    }
  }, opts);
  root.addEventListener(
    "click",
    (e) => {
      const go = (e.target as Element).closest<HTMLElement>("[data-go]")
        ?.dataset.go;
      if (go) void handle(go);
    },
    opts,
  );
  sheet.addEventListener(
    "close",
    () => {
      if (!sheet.open) selectedDay = "";
    },
    opts,
  );
  sheet.addEventListener(
    "cancel",
    (e) => {
      if (busy) e.preventDefault();
    },
    opts,
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        e.target instanceof Element &&
        e.target.closest(".qtabs") &&
        ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
      ) {
        e.preventDefault();
        const index = passTabs.indexOf(passTab),
          size = passTabs.length;
        const next =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? size - 1
              : (index + (e.key === "ArrowLeft" ? -1 : 1) + size) % size;
        void handle("passTab:" + passTabs[next]);
        return;
      }
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        void handle("back");
      }
    },
    opts,
  );
  window.addEventListener("focus", () => void refresh(), opts);
  window.addEventListener(
    "resize",
    () =>
      stage.querySelector(".trackScroll")?.dispatchEvent(new Event("scroll")),
    opts,
  );
  const timer = window.setInterval(() => {
    if (!document.hidden && performance.now() >= deadline) void refresh();
  }, 1000);
  const off = onLangChange(() => {
    sheet.close();
    paint();
  });
  paint();
  void refresh();
  return {
    fullMenu: true,
    destroy() {
      life.abort();
      catalog?.destroy?.();
      off();
      clearInterval(timer);
      root.querySelectorAll("dialog").forEach((d) => d.close());
      root.remove();
    },
  };
}
