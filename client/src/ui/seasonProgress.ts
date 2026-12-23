import { icon } from "../../expedition/client/icons.mjs";
import {
  readyForXP,
  groupReady,
  maxPassXP,
  freeTrack,
  type SeasonState as Pass,
  type PassQuest,
  type QuestPeriod,
} from "../shared/seasonPass";
import {
  lv,
  art,
  illustration,
  format,
  names,
  rewardList,
  premiumName,
  claimable,
  type Reward,
} from "./marketPass";
import { loungeText as l } from "./loungeText";

export type PassTab = "rewards" | QuestPeriod;
export const passTabs: PassTab[] = ["rewards", "daily", "weekly"];
const button = (go: string, body: string, cls: string, attrs = "") =>
  `<button type="button" data-go="${go}" class="${cls}" ${attrs}>${body}</button>`;
function meter(p: Pass) {
  const full = p.xp >= maxPassXP;
  return `<div class="meter"><div><strong>Lv. <b>${lv(p)}</b></strong><span>${full ? "MAX" : (p.xp % 100) + " <i>/ 100 XP</i>"}</span></div><progress class="lds-progress" value="${full ? 100 : p.xp % 100}" max="100" aria-label="${l("レベル進捗", "Level progress", "레벨 진행도")}"></progress></div>`;
}
function navigation(p: Pass, page: PassTab) {
  const titles = {
    rewards: l("シーズン報酬", "Rewards", "시즌 보상"),
    daily: l("デイリー", "Daily", "일일"),
    weekly: l("ウィークリー", "Weekly", "주간"),
  };
  const tabs = passTabs
    .map((key) => {
      const ready =
        key === "rewards"
          ? claimable(p).length > 0
          : groupReady(p, p.quests[key]);
      const label =
        titles[key] +
        (ready ? l("、受取可能", ", rewards available", ", 수령 가능") : "");
      return button(
        "passTab:" + key,
        titles[key] + (ready ? "<i></i>" : ""),
        "qt",
        `aria-label="${label}" aria-pressed="${key === page}"`,
      );
    })
    .join("");
  const collection = l("獲得した特典", "Unlocked items", "획득한 보상");
  return `<div class="qbar"><div class="qtabs" role="group" aria-label="${l("シーズンパス", "Season pass", "시즌 패스")}">${tabs}</div><div class="links">${button("bp:collection", icon("cards") + collection, "textlink", `aria-label="${collection}"`)}${button("bp:help", icon("help"), "info", `aria-label="${l("パスについて", "Pass info", "패스 안내")}"`)}</div></div>`;
}
function rail(p: Pass, rewards: Reward[]) {
  const available = claimable(p);
  function tile(r: Reward) {
    if (r.type === "empty") return illustration(r);
    const got = p.taken.includes(r.id),
      ready = available.some((q) => q.id === r.id);
    const status = got
      ? l("受取済み", "Claimed", "수령 완료")
      : ready
        ? l("受取可能", "Available", "수령 가능")
        : r.paid && !p.premium
          ? l("プレミアム未解放", "Premium preview", "프리미엄 예정")
          : l("未到達", "Locked", "미달성");
    const label =
      names()[Number(r.paid)] + " Lv." + r.lv + " " + format(r) + " " + status;
    return button(
      "bp:item:" + r.id,
      `<span class="gem">${illustration(r)}</span><i>${ready ? l("受取", "Claim", "수령") : icon(got ? "check" : "lock")}</i>`,
      "prize " +
        (got ? "done" : ready ? "ready" : "later") +
        (r.paid ? " paid" : ""),
      `aria-label="${label}" title="${label}"`,
    );
  }
  const current = Math.max(1, lv(p));
  const cols = freeTrack
    .map(
      (_, i) =>
        `<div class="column ${i + 1 === current ? "now" : i + 1 < current ? "past" : ""}"><span class="number"><small>Lv.</small>${i + 1}</span>${tile(rewards[i])}${tile(rewards[i + freeTrack.length])}</div>`,
    )
    .join("");
  const count = available.length;
  const jumps = freeTrack.map((_, i) => i + 1);
  return `<div class="rail"><div class="key"><select class="levelJump" aria-label="${l("レベルに移動", "Go to level", "레벨 이동")}"><option value="">Lv. ${current}</option>${jumps.map((n) => `<option value="${n}">Lv. ${n}</option>`).join("")}</select><b>${names()[0]}</b><b>${icon(p.premium ? "unlock" : "lock")}${names()[1]}</b></div><div class="scrollx">${cols}</div></div>
 <div class="actions">${button("offer", icon(p.premium ? "check" : "lock") + premiumName() + icon("chev"), "lds-button extra")}${button("bp:all", count ? l("一括受取", "Claim all", "모두 받기") + " (" + count + ")" : l("受取可能な報酬なし", "No rewards ready", "수령할 보상 없음"), "lds-button", `data-variant="primary" ${count ? "" : "disabled"}`)}</div>`;
}
function entry(q: PassQuest, full: boolean, locked: boolean) {
  const n = q.target;
  const [symbol, title] = {
    days: [
      "book",
      n === 1
        ? l("ログインする", "Log in", "로그인")
        : l(
            n + "日間ログインする",
            "Log in on " + n + " days",
            n + "일 로그인",
          ),
    ],
    duels: [
      "duel",
      l(
        "対戦を" + n + "回終える",
        "Finish " + n + " duels",
        "대전 " + n + "회 완료",
      ),
    ],
    dailies: [
      "journal",
      l(
        "HOMEのデイリー報酬を" + n + "回受け取る",
        "Claim " + n + " HOME daily rewards",
        "HOME 일일 보상 " + n + "회 수령",
      ),
    ],
  }[q.kind];
  const ready = !locked && !full && readyForXP(q);
  const state = locked
    ? icon("lock") + l("未解放", "Locked", "잠김")
    : q.claimed
      ? icon("check") + l("受取済み", "Claimed", "수령 완료")
      : full
        ? "MAX"
        : l("進行中", "In progress", "진행 중");
  const action = ready
    ? button(
        "passXP:" + q.kind,
        l("受け取る", "Claim", "수령"),
        "lds-button get",
        `aria-label="${title} +${q.xp} XP"`,
      )
    : `<span class="qstate">${state}</span>`;
  return `<div class="qline ${q.claimed ? "claimed" : ready ? "complete" : "active"}"><span class="symbol">${icon(symbol)}</span><div class="qdesc"><strong>${title.replace("報酬を", "報酬を<wbr>")}</strong><div class="qtrack"><progress class="lds-progress" max="${n}" value="${q.progress}" aria-label="${title}"></progress><span>${q.progress} / ${n}</span></div></div><b class="xp">+${q.xp} <small>XP</small></b>${action}</div>`;
}
function nextReward(p: Pass, rewards: Reward[], paid: boolean) {
  const full = p.xp >= maxPassXP;
  const r =
    rewards.find(
      (r) => r.paid === paid && r.type !== "empty" && r.lv > lv(p),
    ) ?? rewards[(paid ? 2 : 1) * freeTrack.length - 1];
  const detail = full
    ? l("最高レベル到達", "Max level", "최고 레벨 달성")
    : l(
        "あと " + (r.lv * 100 - p.xp) + " XP",
        r.lv * 100 - p.xp + " XP left",
        r.lv * 100 - p.xp + " XP 남음",
      );
  return button(
    "bp:item:" + r.id,
    `<span class="targetArt">${illustration(r)}</span><span class="targetText"><small>${full ? "MAX LEVEL" : "NEXT REWARD"}　 /　Lv. ${r.lv}</small><strong>${r.name}</strong><span>${detail} ${icon("chev")}</span></span>`,
    "target shards",
  );
}
function quests(
  p: Pass,
  period: QuestPeriod,
  rewards: Reward[],
  paid: boolean,
) {
  const daily = period === "daily",
    group = p.quests[period],
    list = paid ? group.paidItems : group.items,
    locked = paid && !p.premium,
    full = p.xp >= maxPassXP;
  const deadline = daily
    ? l("毎日 0:00 更新（日本時間）", "Daily 00:00 JST", "매일 0시(KST) 갱신")
    : l(
        "毎週月曜 0:00 更新（日本時間）",
        "Mondays 00:00 JST",
        "매주 월요일 0시(KST) 갱신",
      );
  const total = Math.min(
    maxPassXP - p.xp,
    list.filter(readyForXP).reduce((sum, q) => sum + q.xp, 0),
  );
  const switcher = names()
    .map((name, i) => {
      const ready =
        !full &&
        (!i || p.premium) &&
        (i ? group.paidItems : group.items).some(readyForXP);
      return button(
        "passLane:" + (i ? "paid" : "free"),
        (i && !p.premium ? icon("lock") : "") + name + (ready ? "<i></i>" : ""),
        "lane",
        `aria-pressed="${!!i === paid}"`,
      );
    })
    .join("");
  const claim = total
    ? l("XPを一括受取", "Claim XP", "XP 모두 받기") + "　＋" + total
    : full
      ? "MAX"
      : l("受取可能なXPなし", "No XP ready", "수령할 XP 없음");
  return `<div class="qmain"><div class="qlist"><div class="qheading"><div class="lanes" role="group" aria-label="${l("クエスト区分", "Quest track", "퀘스트 종류")}">${switcher}</div><span>${list.filter((q) => q.progress >= q.target).length} / ${list.length} ${l("達成", "done", "달성")}</span><small>${icon("loop")}${deadline}</small></div>${list.map((q) => entry(q, full, locked)).join("")}</div>${nextReward(p, rewards, paid)}</div>
 <div class="actions qactions">${button("bp:quest", icon("book") + l("XPの獲得方法", "Earning XP", "XP 획득 방법"), "textlink")}${locked ? button("offer", icon("lock") + l("有料パスを見る", "View premium", "유료 패스 보기"), "lds-button extra") : button("passXP:all", claim, "lds-button", `data-variant="primary" ${total ? "" : "disabled"}`)}</div>`;
}
export function passProgress(p: Pass, page: PassTab, paid: boolean) {
  const rewards = rewardList();
  return `<section class="passProgress ${page === "rewards" ? "rewards" : "quests"}">
 <div class="hero"><div class="featureArt"><img src="${art}" alt=""></div><div class="copy"><div class="eyebrow">${icon("book")} SEASON 01</div><h1>${l("星降る書庫", "Starlit Archive", "별이 내리는 서고")}</h1>${meter(p)}</div></div>
 ${navigation(p, page)}${page === "rewards" ? rail(p, rewards) : quests(p, page, rewards, paid)}</section>`;
}
export function xpResult(before: Pass, p: Pass) {
  const level = lv(p),
    up = level > lv(before);
  const unlocked = rewardList().filter(
    (r) =>
      r.lv > lv(before) &&
      r.lv <= level &&
      r.type !== "empty" &&
      (!r.paid || p.premium),
  );
  const title = up
    ? l(
        "Lv. " + level + " に到達しました",
        "Reached Lv. " + level,
        "Lv. " + level + " 달성",
      )
    : p.grantedXP
      ? l("パスXPを受け取りました", "Pass XP claimed", "패스 XP 수령 완료")
      : l("受取済み", "Already claimed", "이미 수령함");
  const body =
    (p.grantedXP ? `<div class="gain">＋${p.grantedXP} XP</div>` : "") +
    meter(p) +
    unlocked
      .map(
        (r) =>
          `<div class="unlockArt">${illustration(r)}</div><p>${names()[Number(r.paid)]}　${format(r)}</p>`,
      )
      .join("");
  return { title, body };
}
