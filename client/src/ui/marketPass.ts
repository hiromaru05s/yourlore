import { wallet } from "./designSystem";
import { icon } from "../../expedition/client/icons.mjs";
import {
  freeTrack,
  xpRates,
  type SeasonState as Pass,
} from "../shared/seasonPass";
import { loungeText as l } from "./loungeText";

const art = "/art/market/season.webp";
const levelCap = freeTrack.length;
const blue = (n: number) => ({
  type: "blue" as const,
  n,
  name: l("ブルーシャード", "Blue Shards", "블루 샤드"),
});
const orange = (n: number) => ({
  type: "orange" as const,
  n,
  name: l("オレンジシャード", "Orange Shards", "오렌지 샤드"),
});
const picture = (name: string, url: string) => ({
  type: "picture" as const,
  name,
  url,
});

const titles = () => ({
  HALF_ELF: l("森の記録", "Forest Records", "숲의 기록"),
  ELF_HAVEN: l("精霊の庭", "Spirit Garden", "정령의 정원"),
  ANCIENT_CIV: l("星の遺跡", "Star Ruins", "별의 유적"),
});
const tracks = () => [
  freeTrack.map((item) =>
    "blue" in item
      ? blue(item.blue)
      : "orange" in item
        ? orange(item.orange)
        : picture(
            titles()[item.picture],
            "/art/cards/" + item.picture + ".webp",
          ),
  ),
  [
    picture(
      l("思索のノエル", "Noel in Thought", "사색의 노엘"),
      "/art/market/noel.webp",
    ),
    blue(500),
    orange(25),
    picture(
      l("果敢なヴェラ", "Fearless Vera", "용감한 베라"),
      "/art/market/vera.webp",
    ),
    blue(600),
    orange(25),
    picture(
      l("春風のルミ", "Lumi in Spring", "봄바람의 루미"),
      "/art/market/lumi.webp",
    ),
    blue(800),
    orange(50),
    picture(l("星詠みのルミ", "Stargazer Lumi", "별을 읽는 루미"), art),
  ],
];
const rewardList = () =>
  tracks().flatMap((lane, t) =>
    lane.map((r, i) => ({ ...r, paid: !!t, lv: i + 1, id: t * levelCap + i })),
  );
type Reward = ReturnType<typeof rewardList>[number];
type Ui = {
  root: HTMLElement;
  btn: (act: string, body: string, cls?: string, attr?: string) => string;
  modal: (title: string, body: string, footer?: string) => void;
  claim: (id: number | "all") => Promise<number[]>;
};
const lv = (p: Pass) => Math.min(levelCap, Math.floor(p.xp / 100));
const unlocked = (p: Pass, r: Reward) => !r.paid && r.lv <= lv(p);
export const claimable = (p: Pass) =>
  rewardList().filter((r) => unlocked(p, r) && !p.taken.includes(r.id));
const names = () => [
  l("無料", "Free", "무료"),
  l("プレミアム", "Premium", "프리미엄"),
];
const format = (r: Reward) =>
  r.name + (r.type === "picture" ? "" : " × " + r.n);
const illustration = (r: Reward) =>
  r.type === "picture"
    ? `<img src="${r.url}" class="artReward" alt="" draggable="false">`
    : wallet(r.n, r.type);
const progress = (p: Pass) =>
  `<div class="progressLine"><strong>Lv. ${lv(p)}</strong><progress class="lds-progress" value="${lv(p) === levelCap ? 100 : p.xp % 100}" max="100" aria-label="${l("次のレベルまでの進捗", "Progress to next level", "다음 레벨까지의 진행도")}"></progress><span>${lv(p) === levelCap ? "MAX" : (p.xp % 100) + " / 100 XP"}</span></div>`;
const tag = () =>
  `<div class="seasonLabel">${icon("book")} ${l("シーズンパス", "Season pass", "시즌 패스")} <i></i> SEASON 01</div>`;

const price = 600;
const premiumName = () => l("プレミアムパス", "Premium pass", "프리미엄 패스");
const previewPrice = () => l("予定価格", "Planned price", "예정 가격");
function premiumBenefits() {
  const bonus = tracks()[1];
  const total = (type: "blue" | "orange") =>
    bonus.reduce((n, r) => n + (r.type === type ? r.n : 0), 0);
  const count = bonus.filter((r) => r.type === "picture").length;
  return `<div class="passBenefits"><span>${icon("cards")}${l("限定イラスト " + count + "枚", count + " exclusive artworks", "한정 일러스트 " + count + "장")}</span>${wallet(total("blue"), "blue")}${wallet(total("orange"), "orange")}</div>`;
}
export function passSummary() {
  return `<span class="visual"><img src="${art}" alt=""></span>${tag()}
 <div class="seasonTitle"><strong>${l("星降る書庫", "Starlit Archive", "별이 내리는 서고")}</strong>
 <span class="premiumTeaser">${icon("cards")}${l("限定イラスト4枚", "4 exclusive illustrations", "한정 일러스트 4장")}</span></div><span class="stripAction">${l("特典を見る", "View perks", "혜택 보기")} ${icon("chev")}</span>`;
}
function slot(p: Pass, r: Reward, progressPage: boolean) {
  const got = progressPage && p.taken.includes(r.id),
    open = progressPage && unlocked(p, r);
  const state =
    !progressPage && !r.paid
      ? ""
      : got
        ? l("受取済み", "Claimed", "수령 완료")
        : open
          ? l("受取可能", "Available", "수령 가능")
          : r.paid
            ? l("プレミアム未解放", "Premium preview", "프리미엄 예정")
            : l("未到達", "Locked", "미달성");
  const label =
    names()[Number(r.paid)] + " Lv." + r.lv + " " + format(r) + " " + state;
  return `<button class="reward ${got ? "got" : open ? "available" : "locked"} ${r.paid ? "premium" : ""}" data-go="bp:item:${r.id}" title="${label}" aria-label="${label}">
 ${illustration(r)}
 ${progressPage || r.paid ? `<i>${got ? icon("check") : open ? l("受取", "Claim", "수령") : icon("lock")}</i>` : ""}</button>`;
}
export function passView(p: Pass, progressPage: boolean) {
  const count = claimable(p).length,
    rewards = rewardList();
  return `<section class="seasonPage ${progressPage ? "passProgress" : "passOffer"}">
 <div class="panorama"><img src="${art}" alt="" class="fullArt">
 <div class="seasonIntro">${progressPage ? tag() : `<div class="offerEyebrow">${icon("book")}${premiumName()}<span></span> SEASON 01</div>`}
 <h1>${l("星降る書庫", "Starlit Archive", "별이 내리는 서고")}</h1>
 ${
   progressPage
     ? ` ${progress(p)}
 <div class="passLinks"><button data-go="bp:quest">${icon("journal")} ${l("クエスト", "Quests", "퀘스트")}</button><button data-go="bp:help">${icon("help")} ${l("パスについて", "Pass info", "패스 안내")}</button></div>`
     : `<div class="bonusLabel">${l("全10レベルの追加報酬", "Extra rewards across 10 levels", "10레벨 추가 보상")}</div>${premiumBenefits()}`
 }
 </div>
 <button class="artView" data-go="bp:item:19">${l("限定イラスト　星詠みのルミ", "Stargazer Lumi", "별을 읽는 루미")} ${icon("full")}</button>
 </div>
 <div class="passTitle"><h2>${progressPage ? l("シーズン報酬", "Season rewards", "시즌 보상") : l("報酬一覧", "Rewards", "보상 목록")}</h2><small>REWARDS</small>
 <div class="spacer"></div>${progressPage ? `<button data-go="bp:collection">${icon("cards")} ${l("収集したイラスト", "Collected art", "수집한 일러스트")} ${icon("chev")}</button>` : `<button data-go="bp:terms">${icon("help")} ${l("パスの仕組み", "How it works", "패스 안내")}</button>`}</div>
 <div class="trackMoves"><button data-go="bp:previous" aria-label="${l("前のレベル", "Previous level", "이전 레벨")}">${icon("back")}</button><button data-go="bp:current">${progressPage ? "Lv. " + lv(p) : "Lv. 1"}</button><button data-go="bp:next" aria-label="${l("次のレベル", "Next level", "다음 레벨")}">${icon("arrow")}</button></div>
 <div class="tracks">
 <div class="legend"><span>${l("レベル", "Level", "레벨")}</span><b>${l("無料", "Free", "무료")}</b><b class="premium">${icon("lock")} ${l("プレミアム", "Premium", "프리미엄")}</b></div>
 <div class="trackScroll lds-scroll">${freeTrack
   .map(
     (
       _,
       i,
     ) => `<div class="tier ${!progressPage ? "" : i + 1 === Math.max(1, lv(p)) ? "here" : i + 1 < lv(p) ? "past" : ""}">
 <strong>${i + 1}</strong>${slot(p, rewards[i], progressPage)}${slot(p, rewards[levelCap + i], progressPage)}</div>`,
   )
   .join("")}</div>
 </div>
 <div class="passActions">
 ${
   progressPage
     ? `<button class="lds-button upsell" data-go="offer" data-size="lg">${premiumName()} ${icon("chev")}</button>
 <button class="lds-button" data-size="lg" data-variant="primary" data-go="bp:all" ${count ? "" : "disabled"}>${count ? l("一括受取", "Claim all", "모두 받기") + " (" + count + ")" : l("受取可能な報酬なし", "No rewards ready", "수령할 보상 없음")}</button>`
     : `<div class="passCondition">${icon("lock")}<span>${l("購入で下段を解放。到達済みのレベルも対象です。", "Unlock the bottom row, including levels already reached.", "구매 시 이미 달성한 레벨을 포함해 하단 보상이 열립니다.")}</span></div>
 <button class="lds-button upsell offerBuy" data-go="bp:order"><span>${l("購入内容を確認", "Review purchase", "구매 내용 확인")}</span><span class="offerPrice"><small>${previewPrice()}</small> ${wallet(price, "orange")}</span>${icon("chev")}</button>`
 }
 </div></section>`;
}

export async function passAction(
  act: string,
  p: Pass,
  ui: Ui,
  progressPage: boolean,
) {
  const rewards = rewardList(),
    [, cmd, index] = act.split(":"),
    id = Number(index),
    r = rewards[id];
  const button = (code: string, title: string, main = false) =>
    ui.btn("bp:" + code, title, main ? "lds-button primary" : "lds-button");
  const close = ui.btn("cancel", l("閉じる", "Close", "닫기"), "lds-button");
  if (["previous", "current", "next"].includes(cmd)) {
    const row = ui.root.querySelector<HTMLElement>(".trackScroll")!;
    const origin =
      row.querySelector<HTMLElement>(".here") ??
      (row.firstElementChild as HTMLElement);
    const step =
      (row.children[1] as HTMLElement).offsetLeft -
      (row.children[0] as HTMLElement).offsetLeft;
    row.scrollTo({
      left:
        cmd === "current"
          ? origin.offsetLeft - (row.clientWidth - origin.clientWidth) / 2
          : row.scrollLeft +
            (cmd === "previous" ? -1 : 1) *
              step *
              Math.max(1, Math.floor(row.clientWidth / step) - 1),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    return;
  }

  if (cmd === "quest") {
    const tasks = [
      ["days", "book", l("ログイン", "Login days", "로그인 일수")],
      [
        "duels",
        "duel",
        l("LOREで対戦を終える", "Finish a LORE duel", "LORE 대전 완료"),
      ],
      [
        "dailies",
        "journal",
        l(
          "デイリー報酬を受け取る",
          "Claim a daily quest reward",
          "일일 퀘스트 보상 수령",
        ),
      ],
    ] as const;
    return ui.modal(
      l("シーズンクエスト", "Season quests", "시즌 퀘스트"),
      `<p>${l("100 XP でレベルが1つ上がります。ログインは日本時間の毎日0時に更新されます。", "Each level takes 100 XP. Login days reset at midnight JST.", "100 XP마다 레벨이 오릅니다. 로그인은 매일 0시(KST)에 갱신됩니다.")}</p>
       <div class="questList">${tasks.map(([key, ico, label]) => `<div>${icon(ico)}<span>${label}<b>＋${xpRates[key]} XP</b></span><strong>× ${p.activity[key]}</strong></div>`).join("")}</div>${progress(p)}`,
    );
  }
  if (cmd === "help")
    return ui.modal(
      l("星降る書庫", "Starlit Archive", "별이 내리는 서고"),
      `<p>${l("ログインや対戦でXPを集めて、全10レベルの報酬を獲得しましょう。無料のLv.4とLv.8ではオレンジシャードを各10個受け取れます。イラストはパス内で鑑賞できます。", "Log in or duel to earn XP across ten levels. Free levels 4 and 8 each grant 10 Orange Shards. View collected art here.", "로그인이나 대전으로 XP를 모아 10레벨까지 보상을 받으세요. 무료 4, 8레벨에서 오렌지 샤드를 10개씩 받습니다. 수집한 일러스트는 여기서 감상할 수 있습니다.")}</p>`,
      close +
        button(
          "quest",
          l("クエストを見る", "View quests", "퀘스트 보기"),
          true,
        ),
    );
  if (cmd === "terms")
    return ui.modal(
      premiumName(),
      `<p>${l("上段は全員が受け取れる無料報酬です。プレミアムパスを購入すると、同じレベルの下段の報酬も受け取れます。購入前に到達したレベルにも適用されます。", "The top row is free. Premium adds the bottom row, including every level reached before purchase.", "상단은 무료 보상입니다. 프리미엄 구매 시 이미 달성한 레벨을 포함해 하단 보상도 받을 수 있습니다.")}</p>
    <p>${l("進捗の確認と報酬の受取は、HOMEのプロフィール下にあるシーズンパスから行えます。", "Open the season pass below your HOME profile to check progress and claim rewards.", "HOME 프로필 아래의 시즌 패스에서 진행 상황을 확인하고 보상을 받으세요.")}</p>`,
      close,
    );
  if (cmd === "order")
    return ui.modal(
      premiumName(),
      `<div class="orderCover"><strong>${l("星降る書庫", "Starlit Archive", "별이 내리는 서고")}</strong><small>SEASON 01</small></div>
    ${premiumBenefits()}
    <p>${l("今シーズンのプレミアム報酬が対象です。レベルは購入後もそのまま引き継がれます。", "Adds premium rewards for this season. Keep all your current levels.", "이번 시즌 프리미엄 보상이 추가됩니다. 기존 레벨은 유지됩니다.")}</p>
    <div class="orderPrice"><span>${previewPrice()}</span>${wallet(price, "orange")}<span>${l("所持", "Balance", "보유")}</span>${wallet(p.orange, "orange")}</div>`,
      close +
        ui.btn(
          "unavailable",
          icon("lock") + l("販売準備中", "Coming soon", "판매 준비 중"),
          "lds-button",
          "disabled",
        ),
    );
  if (!progressPage && cmd === "item" && r) {
    return ui.modal(
      r.name,
      `<div class="rewardDetail">${r.type === "picture" ? button("view:" + id, illustration(r) + icon("full")) : illustration(r)}</div>
      <p>${r.paid ? icon("lock") : ""} ${names()[+r.paid]}　Lv.${r.lv}</p>`,
      close +
        (r.paid
          ? button(
              "order",
              l("購入内容を確認", "Review purchase", "구매 내용 확인"),
              true,
            )
          : ""),
    );
  }
  if (!progressPage && cmd !== "view") return;
  if (cmd === "collection") {
    const owned = rewards.filter(
      (a) => a.type === "picture" && p.taken.includes(a.id),
    );
    return ui.modal(
      l("収集したイラスト", "Collected art", "수집한 일러스트"),
      owned.length
        ? `<div class="collection">${owned.map((a) => button("item:" + a.id, illustration(a) + "<span>" + a.name + "</span>")).join("")}</div>`
        : l(
            "<p>無料のLv.3で最初のイラストを受け取れます。</p>",
            "<p>Claim your first illustration at Lv.3.</p>",
            "<p>무료 3레벨에서 첫 일러스트를 받으세요.</p>",
          ),
    );
  }
  if (cmd === "item" && r) {
    const owned = p.taken.includes(id),
      paid = r.paid;
    const status = owned
      ? l("受取済み", "Claimed", "수령 완료")
      : unlocked(p, r)
        ? l("受け取れます", "Available", "수령 가능")
        : paid
          ? l("プレミアム準備中", "Premium coming soon", "프리미엄 준비 중")
          : l(
              "Lv." + r.lv + "で受け取れます",
              "Reach Lv." + r.lv,
              "Lv." + r.lv + " 달성 시 수령 가능",
            );
    const next = owned
      ? ""
      : paid
        ? ui.btn("offer", premiumName(), "lds-button primary")
        : unlocked(p, r)
          ? button("take:" + id, l("受け取る", "Claim", "수령"), true)
          : button(
              "quest",
              l("クエストを見る", "View quests", "퀘스트 보기"),
              true,
            );
    return ui.modal(
      r.name,
      `<div class="rewardDetail">${r.type === "picture" ? button("view:" + id, illustration(r) + icon("full")) : illustration(r)}</div><p>${names()[+r.paid]}　Lv.${r.lv}　／　${status}</p>`,
      close + next,
    );
  }
  if (cmd === "view" && r?.type === "picture") {
    const gallery = document.createElement("dialog");
    gallery.className = "lightbox";
    gallery.setAttribute("aria-label", r.name);
    gallery.innerHTML = `<button type="button" aria-label="${l("鑑賞を終える", "Close", "닫기")}"><img src="${r.url}" alt="${r.name}">${icon("close")}</button>`;
    gallery.onclick = () => gallery.close();
    gallery.onclose = () => gallery.remove();
    ui.root.append(gallery);
    gallery.showModal();
    return;
  }

  if (cmd === "take" || cmd === "all") {
    const granted = await ui.claim(cmd === "all" ? "all" : id);
    if (!ui.root.isConnected) return;
    const list = rewards.filter((a) => granted.includes(a.id));
    if (!list.length)
      return ui.modal(l("受取済み", "Claimed", "수령 완료"), "", close);
    ui.modal(
      l("報酬を受け取りました", "Rewards claimed", "보상을 받았습니다"),
      `<div class="loot">${list.map((a) => `<div>${illustration(a)}<b>${a.name}</b></div>`).join("")}</div>`,
      close +
        (list.some((a) => a.type === "picture")
          ? button(
              "collection",
              l("イラストを見る", "View art", "일러스트 보기"),
              true,
            )
          : ""),
    );
  }
}

// Rebind only after replacing the pass page. Detached tracks own their listeners.
export function bindTrack(root: HTMLElement, left?: number) {
  const scroller = root.querySelector<HTMLElement>(".trackScroll");
  if (!scroller) return;
  const current =
    scroller.querySelector<HTMLElement>(".here") ??
    (scroller.firstElementChild as HTMLElement);
  const controls = root.querySelector<HTMLElement>(".trackMoves")!;
  const update = () => {
    const end = scroller.scrollWidth - scroller.clientWidth;
    controls.hidden = end < 2;
    controls.querySelector<HTMLButtonElement>("button:first-child")!.disabled =
      scroller.scrollLeft < 2;
    controls.querySelector<HTMLButtonElement>("button:last-child")!.disabled =
      scroller.scrollLeft >= end - 2;
  };
  scroller.scrollLeft =
    left ??
    Math.max(
      0,
      current.offsetLeft - (scroller.clientWidth - current.clientWidth) / 2,
    );
  scroller.addEventListener("scroll", update);
  update();
}
