import { wallet, shardLabel } from "./designSystem";
import { icon } from "../../expedition/client/icons.mjs";
import {
  freeTrack,
  maxPassXP,
  readyForXP,
  passRewards,
  rewardLevel,
  levelCap,
  xpRates,
  type PassItem,
  type SeasonState as Pass,
} from "../shared/seasonPass";
import { loungeText as l } from "./loungeText";

export const art = "/art/market/attune-wish.webp";
export function special(item: PassItem) {
  const items: Record<PassItem, [string, string, string]> = {
    sleeve: [
      "cards",
      l("イベントカードスリーブ", "Event card sleeve", "이벤트 카드 슬리브"),
      l("スリーブ", "Sleeve", "슬리브"),
    ],
    grave: [
      "archive",
      l("イベント墓地スキン", "Event graveyard skin", "이벤트 묘지 스킨"),
      l("墓地", "Graveyard", "묘지"),
    ],
    stand: [
      "deck",
      l(
        "イベントデッキスタンドスキン",
        "Event deck stand skin",
        "이벤트 덱 받침 스킨",
      ),
      l("デッキ台", "Deck stand", "덱 받침"),
    ],
    lumi: [
      "friends",
      l("キャラクター ルミ", "Character · Lumi", "캐릭터 루미"),
      l("ルミ", "Lumi", "루미"),
    ],
    rare: [
      "help",
      l(
        "レアキャラクター（未定）",
        "Rare character (TBD)",
        "레어 캐릭터 (미정)",
      ),
      l("レア・未定", "Rare · TBD", "레어 미정"),
    ],
    field: [
      "map",
      l(
        "イベントバトルフィールドスキン",
        "Event battlefield skin",
        "이벤트 전장 스킨",
      ),
      l("戦場", "Battlefield", "전장"),
    ],
    background: [
      "book",
      l(
        "祭りのキャラ背景",
        "Festival character background",
        "축제 캐릭터 배경",
      ),
      l("祭りの背景", "Festival BG", "축제 배경"),
    ],
    festivalLumi: [
      "friends",
      l(
        "キャラクター 祭りのルミ",
        "Character · Festival Lumi",
        "캐릭터 축제의 루미",
      ),
      l("祭りのルミ", "Festival Lumi", "축제의 루미"),
    ],
  };
  const [symbol, name, short] = items[item];
  return { type: "item" as const, symbol, name, short };
}
const rewardList = () =>
  passRewards.map((r, id) => {
    const info = !r
      ? {
          type: "empty" as const,
          name: l("報酬なし", "No reward", "보상 없음"),
        }
      : "item" in r
        ? special(r.item)
        : "blue" in r
          ? { type: "blue" as const, n: r.blue, name: shardLabel("blue") }
          : {
              type: "orange" as const,
              n: r.orange,
              name: shardLabel("orange"),
            };
    return { ...info, id, lv: rewardLevel(id), paid: id >= levelCap };
  });
type Reward = ReturnType<typeof rewardList>[number];
type Ui = {
  root: HTMLElement;
  btn: (act: string, body: string, cls?: string, attr?: string) => string;
  modal: (title: string, body: string, footer?: string) => void;
  claim: (id: number | "all") => Promise<number[]>;
};
const lv = (p: Pass) => Math.min(levelCap, Math.floor(p.xp / 100));
const unlocked = (p: Pass, r: Reward) =>
  r.type !== "empty" && (!r.paid || p.premium) && r.lv <= lv(p);
export const claimable = (p: Pass) =>
  rewardList().filter((r) => unlocked(p, r) && !p.taken.includes(r.id));
const names = () => [
  l("ノーマル", "Normal", "노멀"),
  l("プレミアム", "Premium", "프리미엄"),
];
const format = (r: Reward) => r.name + ("n" in r ? " × " + r.n : "");
const illustration = (r: Reward) =>
  r.type === "empty"
    ? `<span class="emptyReward" aria-label="${r.name}">—</span>`
    : r.type === "item"
      ? `<span class="specialReward">${icon(r.symbol)}<span>${r.short}</span></span>`
      : wallet(r.n, r.type);
const pendingItem = () =>
  l(
    "獲得した特典はパスに保存されます。装備・使用は準備中です。",
    "Unlocks are saved in your pass. Equipping and use are coming later.",
    "획득한 보상은 패스에 저장됩니다. 장착 및 사용은 준비 중입니다.",
  );
const progress = (p: Pass) =>
  `<div class="progressLine"><strong>Lv. ${lv(p)}</strong><progress class="lds-progress" value="${lv(p) === levelCap ? 100 : p.xp % 100}" max="100" aria-label="${l("次のレベルまでの進捗", "Progress to next level", "다음 레벨까지의 진행도")}"></progress><span>${lv(p) === levelCap ? "MAX" : (p.xp % 100) + " / 100 XP"}</span></div>`;
const tag = () =>
  `<div class="seasonLabel">${icon("book")} ${l("プレミアムパス", "Premium pass", "프리미엄 패스")} <i></i> SEASON 01</div>`;

export const seasonTitle = () =>
  l("アチューンの願い", "Attune’s Wish", "어튠의 소원");
export function premiumPreview(p: Pass) {
  const daily = p.quests.daily.paidItems.filter(readyForXP);
  const weekly = p.quests.weekly.paidItems.filter(readyForXP);
  const count = daily.length + weekly.length;
  const sum = (list: typeof daily) => list.reduce((s, q) => s + q.xp, 0);
  const dailyXP = Math.min(maxPassXP - p.xp, sum(daily));
  const weeklyXP = Math.min(maxPassXP - p.xp - dailyXP, sum(weekly));
  const amount = dailyXP + weeklyXP;
  const level = Math.floor((p.xp + amount) / 100);
  const items = rewardList().filter(
    (r) =>
      r.paid && r.type !== "empty" && r.lv <= level && !p.taken.includes(r.id),
  ).length;
  return { daily, weekly, dailyXP, weeklyXP, count, amount, level, items };
}
const price = 600;
const premiumName = () => l("プレミアムパス", "Premium pass", "프리미엄 패스");
const previewPrice = () => l("予定価格", "Planned price", "예정 가격");
function premiumBenefits() {
  const bonus = rewardList().filter((r) => r.paid);
  const total = (type: "blue" | "orange") =>
    bonus.reduce((n, r) => n + (r.type === type ? r.n : 0), 0);
  const count = bonus.filter((r) => r.type === "item").length;
  return `<div class="passBenefits"><span>${icon("cards")}${l("限定特典 " + count + "種", count + " exclusive items", "한정 보상 " + count + "종")}</span>${wallet(total("blue"), "blue")}${wallet(total("orange"), "orange")}</div>`;
}
export function passSummary() {
  return `<span class="visual"><img src="${art}" alt=""></span>${tag()}
 <div class="seasonTitle"><strong>${seasonTitle()}</strong>
 <span class="premiumTeaser">${icon("cards")}${l("追加のクエストと報酬", "Premium quests & rewards", "추가 퀘스트와 추가 보상")}</span></div><span class="stripAction">${l("特典を見る", "View perks", "혜택 보기")} ${icon("chev")}</span>`;
}
export {
  lv,
  illustration,
  format,
  names,
  rewardList,
  premiumName,
  type Reward,
};
export function passOffer(p: Pass) {
  const rewards = rewardList();
  function slot(r: Reward) {
    if (r.type === "empty") return illustration(r);
    const label =
      names()[Number(r.paid)] +
      " Lv." +
      r.lv +
      " " +
      format(r) +
      (r.paid && !p.premium
        ? " " + l("プレミアム未解放", "Premium preview", "프리미엄 예정")
        : "");
    return `<button class="reward locked ${r.paid ? "premium" : ""}" data-go="bp:item:${r.id}" title="${label}" aria-label="${label}">${illustration(r)}${r.paid && !p.premium ? `<i>${icon("lock")}</i>` : ""}</button>`;
  }
  return `<section class="seasonPage passOffer">
 <div class="panorama"><img src="${art}" alt="" class="fullArt">
 <div class="seasonIntro"><div class="offerEyebrow">${icon("book")}${premiumName()}<span></span> SEASON 01</div>
 <h1>${seasonTitle()}</h1>
 <div class="bonusLabel">${l("クエストと全55レベルの追加報酬", "Premium quests and 55 bonus levels", "추가 퀘스트와 55레벨 추가 보상")}</div>${premiumBenefits()}
 </div>
 </div>
 <div class="passTitle"><h2>${l("報酬一覧", "Rewards", "보상 목록")}</h2><small>REWARDS</small>
 <div class="spacer"></div><button data-go="bp:terms">${icon("help")} ${l("パスの仕組み", "How it works", "패스 안내")}</button></div>
 <div class="trackMoves"><button data-go="bp:previous" aria-label="${l("前のレベル", "Previous level", "이전 레벨")}">${icon("back")}</button><button data-go="bp:current">Lv. 1</button><button data-go="bp:next" aria-label="${l("次のレベル", "Next level", "다음 레벨")}">${icon("arrow")}</button></div>
 <div class="tracks">
 <div class="legend"><span>${l("レベル", "Level", "레벨")}</span><b>${names()[0]}</b><b class="premium">${icon(p.premium ? "unlock" : "lock")} ${names()[1]}</b></div>
 <div class="trackScroll lds-scroll">${freeTrack.map((_, i) => `<div class="tier"><strong>${i + 1}</strong>${slot(rewards[i])}${slot(rewards[levelCap + i])}</div>`).join("")}</div>
 </div>
 <div class="passActions">${
   p.premium
     ? `<div class="passCondition">${icon("check")}${l("解放済み", "Unlocked", "해제됨")}</div>`
     : `
 <div class="passCondition">${icon("lock")}<span>${l("購入で下段を解放。到達済みのレベルも対象です。", "Unlock the bottom row, including levels already reached.", "구매 시 이미 달성한 레벨을 포함해 하단 보상이 열립니다.")}</span></div>
 <button class="lds-button upsell offerBuy" data-go="bp:order"><span>${l("購入内容を確認", "Review purchase", "구매 내용 확인")}</span><span class="offerPrice"><small>${previewPrice()}</small> ${wallet(price, "orange")}</span>${icon("chev")}</button>
`
 } </div></section>`;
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
      l("XPの獲得方法", "Earning XP", "XP 획득 방법"),
      `<p>${l("100 XPで1レベル上がります。以下のXPは自動で加算されます。", "Each level takes 100 XP. The XP below is added automatically.", "100 XP마다 레벨이 오릅니다. 아래 XP는 자동으로 지급됩니다.")}</p>
       <div class="questList">${tasks.map(([key, ico, label]) => `<div>${icon(ico)}<span>${label}<b>＋${xpRates[key]} XP</b></span><strong>× ${p.activity[key]}</strong></div>`).join("")}</div><p>${l("クエストの追加XPは更新前に受け取ってください。デイリーは毎日、ウィークリーは毎週月曜の日本時間0時に更新されます。上限はLv.55です。", "Claim bonus XP before reset at midnight JST, daily or on Mondays for weekly quests. The cap is Lv.55.", "추가 XP는 매일 또는 매주 월요일 0시(KST)에 초기화되기 전에 수령하세요. 최대 레벨은 55입니다.")}</p>${progress(p)}`,
    );
  }
  if (cmd === "help")
    return ui.modal(
      seasonTitle(),
      `<p>${l("100 XPごとにレベルアップします。プレミアムも解放前から進み、解放後は達成済みの分も各更新前まで受け取れます。", "Gain a level every 100 XP. Premium quests progress before unlock. Claim completed quests after unlocking and before reset.", "100 XP마다 레벨이 오릅니다. 프리미엄도 해제 전부터 진행되며 해제 후 초기화 전까지 달성한 보상을 받을 수 있습니다.")}</p>
      <p>${l("Lv.50ではノーマルでルミ、プレミアムで祭りのルミを獲得。Lv.51〜55では各レベル、各段でブルーシャード50個を受け取れます。", "Level 50 grants Lumi on Normal and Festival Lumi on Premium. Levels 51–55 grant 50 Blue Shards per level on each track.", "50레벨 노멀 보상은 루미, 프리미엄 보상은 축제의 루미입니다. 51~55레벨은 각 단계에서 트랙별로 블루 샤드 50개를 받습니다.")}</p><p>${pendingItem()}</p>`,
      close +
        button("quest", l("XPの獲得方法", "Earning XP", "XP 획득 방법")) +
        button(
          "collection",
          l("獲得した特典", "Unlocked items", "획득한 보상"),
        ),
    );
  if (cmd === "terms")
    return ui.modal(
      premiumName(),
      `<p>${l("上段はノーマルの報酬です。プレミアムパスを購入すると、同じレベルの下段の報酬も受け取れます。購入前に到達したレベルにも適用されます。", "The top row is Normal. Premium adds the bottom row, including every level reached before purchase.", "상단은 노멀 보상입니다. 프리미엄 구매 시 이미 달성한 레벨을 포함해 하단 보상도 받을 수 있습니다.")}</p>
    <p>${l("進捗の確認と報酬の受取は、HOMEのプレミアムパスから行えます。", "Open the premium pass on HOME to check progress and claim rewards.", "HOME의 프리미엄 패스에서 진행 상황을 확인하고 보상을 받으세요.")}</p>`,
      close,
    );
  if (cmd === "order" && !p.premium) {
    const { daily, weekly, dailyXP, weeklyXP, amount, level, items } =
      premiumPreview(p);
    const row = (label: string, value: string) =>
      `<div><span>${label}</span><b>${value}</b></div>`;
    const count = (n: number) =>
      l(n + " 件達成", n + " completed", n + "개 달성");
    return ui.modal(
      premiumName(),
      `
      <div class="passReceipt"><small>SEASON 01　／　${seasonTitle()}</small>
      <p>${l("解放後に受け取れるXP", "XP available after unlock", "해제 후 받을 수 있는 XP")}</p><strong>+${amount} XP</strong>
      ${row(l("デイリー", "Daily", "일일") + "　" + count(daily.length), "+" + dailyXP + " XP")}
      ${row(l("ウィークリー", "Weekly", "주간") + "　" + count(weekly.length), "+" + weeklyXP + " XP")}
      ${row(l("受取後のレベル", "After claiming", "수령 후 레벨"), "Lv. " + lv(p) + (level !== lv(p) ? " → " + level : ""))}
      ${row(names()[1] + l("報酬", " rewards", " 보상"), l(items + " 件", String(items), items + "개"))}
      ${row(previewPrice(), wallet(price, "orange"))}
      </div><p>${l("プレミアムも解放前から進みます。達成状況は各クエストの更新時にリセットされます。", "Premium progresses before unlock. Progress resets with each quest period.", "프리미엄도 해제 전부터 진행되며 퀘스트 갱신 시 초기화됩니다.")}</p>`,
      close +
        (progressPage
          ? ui.btn(
              "offer",
              l("特典を見る", "View perks", "혜택 보기"),
              "lds-button primary",
            )
          : "") +
        ui.btn(
          "unavailable",
          icon("lock") + l("販売準備中", "Coming soon", "판매 준비 중"),
          "lds-button",
          "disabled",
        ),
    );
  }
  if (cmd === "item" && r?.type === "empty") return;
  if (!progressPage && cmd === "item" && r) {
    return ui.modal(
      r.name,
      `<div class="rewardDetail">${illustration(r)}</div>${r.type === "item" ? `<p>${pendingItem()}</p>` : ""}
      <p>${r.paid && !p.premium ? icon("lock") : ""} ${names()[+r.paid]}　Lv.${r.lv}</p>`,
      close +
        (r.paid && !p.premium
          ? button(
              "order",
              l("購入内容を確認", "Review purchase", "구매 내용 확인"),
              true,
            )
          : ""),
    );
  }
  if (!progressPage) return;
  if (cmd === "collection") {
    const owned = rewards.filter(
      (r) => r.type === "item" && p.taken.includes(r.id),
    );
    return ui.modal(
      l("獲得した特典", "Unlocked items", "획득한 보상"),
      (owned.length
        ? `<div class="passOwned">${owned.map((a) => button("item:" + a.id, illustration(a) + "<span>" + a.name + "</span>")).join("")}</div>`
        : l(
            "<p>Lv.20で最初のイベント特典を獲得できます。</p>",
            "<p>Your first event item is at Lv.20.</p>",
            "<p>20레벨에서 첫 이벤트 보상을 받습니다.</p>",
          )) + `<p>${pendingItem()}</p>`,
    );
  }
  if (cmd === "item" && r) {
    const owned = p.taken.includes(id),
      paid = r.paid && !p.premium;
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
          : ui.btn(
              "passTab:daily",
              l("クエストを見る", "View quests", "퀘스트 보기"),
              "lds-button primary",
            );
    return ui.modal(
      r.name,
      `<div class="rewardDetail">${illustration(r)}</div>${r.type === "item" ? `<p>${pendingItem()}</p>` : ""}<p>${names()[+r.paid]}　Lv.${r.lv}　／　${status}</p>`,
      close + next,
    );
  }
  if (cmd === "take" || cmd === "all") {
    const granted = await ui.claim(cmd === "all" ? "all" : id);
    if (!ui.root.isConnected) return;
    const list = rewards.filter((a) => granted.includes(a.id));
    const loot = (["blue", "orange"] as const)
      .flatMap((type) => {
        const n = list.reduce((sum, r) => sum + (r.type === type ? r.n : 0), 0);
        return n
          ? [`<div>${wallet(n, type)}<b>${shardLabel(type)}</b></div>`]
          : [];
      })
      .concat(
        list
          .filter((r) => r.type === "item")
          .map((r) => `<div>${illustration(r)}<b>${r.name}</b></div>`),
      );
    if (!list.length)
      return ui.modal(l("受取済み", "Claimed", "수령 완료"), "", close);
    ui.modal(
      l("報酬を受け取りました", "Rewards claimed", "보상을 받았습니다"),
      `<div class="loot">${loot.join("")}</div>`,
      close +
        (list.some((a) => a.type === "item")
          ? button(
              "collection",
              l("特典を見る", "View items", "보상 보기"),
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
