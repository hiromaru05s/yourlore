import { icon } from "../../expedition/client/icons.mjs";
import {
  readyForXP,
  maxPassXP,
  freeTrack,
  type SeasonState as Pass,
  type PassQuest,
  type QuestPeriod,
} from "../shared/seasonPass";
import {
  lv,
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
          : p.xp < maxPassXP && p.quests[key].items.some(readyForXP);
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
  const collection = l("収集したイラスト", "Collected art", "수집한 일러스트");
  return `<div class="qbar"><div class="qtabs" role="group" aria-label="${l("シーズンパス", "Season pass", "시즌 패스")}">${tabs}</div><div class="links">${button("bp:collection", icon("cards") + collection, "textlink", `aria-label="${collection}"`)}${button("bp:help", icon("help"), "info", `aria-label="${l("パスについて", "Pass info", "패스 안내")}"`)}</div></div>`;
}
function rail(p: Pass, rewards: Reward[]) {
  const available = claimable(p);
  function tile(r: Reward) {
    const got = p.taken.includes(r.id),
      ready = available.some((q) => q.id === r.id);
    const status = got
      ? l("受取済み", "Claimed", "수령 완료")
      : ready
        ? l("受取可能", "Available", "수령 가능")
        : r.paid
          ? l("プレミアム未解放", "Premium preview", "프리미엄 예정")
          : l("未到達", "Locked", "미달성");
    const label =
      names()[Number(r.paid)] + " Lv." + r.lv + " " + format(r) + " " + status;
    return button(
      "bp:item:" + r.id,
      `<span class="gem">${illustration(r)}</span><i>${ready ? l("受取", "Claim", "수령") : icon(got ? "check" : "lock")}</i>`,
      "prize " +
        (got ? "done" : ready ? "ready" : "later") +
        (r.paid ? " paid" : "") +
        (r.type === "picture" ? " pic" : ""),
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
  return `<div class="rail"><div class="key"><span>${l("レベル", "Level", "레벨")}</span><b>${names()[0]}</b><b>${icon("lock")}${names()[1]}</b></div><div class="scrollx">${cols}</div></div>
 <div class="actions">${button("offer", icon("lock") + premiumName() + icon("chev"), "lds-button extra")}${button("bp:all", count ? l("一括受取", "Claim all", "모두 받기") + " (" + count + ")" : l("受取可能な報酬なし", "No rewards ready", "수령할 보상 없음"), "lds-button", `data-variant="primary" ${count ? "" : "disabled"}`)}</div>`;
}
function entry(q: PassQuest, full: boolean) {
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
  const ready = !full && readyForXP(q);
  const state = q.claimed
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
function nextReward(p: Pass, rewards: Reward[]) {
  const full = p.xp >= maxPassXP;
  const r = rewards[full ? freeTrack.length - 1 : lv(p)];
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
    "target " + (r.type === "picture" ? "illustrated" : "shards"),
  );
}
function quests(p: Pass, period: QuestPeriod, rewards: Reward[]) {
  const daily = period === "daily",
    list = p.quests[period].items,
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
  const title = daily
    ? l("今日のクエスト", "Daily quests", "오늘의 퀘스트")
    : l("今週のクエスト", "Weekly quests", "이번 주 퀘스트");
  const claim = total
    ? l("XPを一括受取", "Claim XP", "XP 모두 받기") + "　＋" + total
    : full
      ? "MAX"
      : l("受取可能なXPなし", "No XP ready", "수령할 XP 없음");
  return `<div class="qmain"><div class="qlist"><div class="qheading"><h2>${title}</h2><span>${list.filter((q) => q.progress >= q.target).length} / ${list.length} ${l("達成", "done", "달성")}</span><small>${icon("loop")}${deadline}</small></div>${list.map((q) => entry(q, full)).join("")}</div>${nextReward(p, rewards)}</div>
 <div class="actions qactions">${button("bp:quest", icon("book") + l("XPの獲得方法", "Earning XP", "XP 획득 방법"), "textlink")}${button("passXP:all", claim, "lds-button", `data-variant="primary" ${total ? "" : "disabled"}`)}</div>`;
}
export function passProgress(p: Pass, page: PassTab) {
  const rewards = rewardList(),
    star = rewards[rewards.length - 1];
  return `<section class="passProgress ${page === "rewards" ? "rewards" : "quests"}">
 <div class="hero">${button("bp:view:" + star.id, illustration(star) + `<span>${star.name} ${icon("full")}</span>`, "featureArt")}<div class="copy"><div class="eyebrow">${icon("book")} SEASON 01</div><h1>${l("星降る書庫", "Starlit Archive", "별이 내리는 서고")}</h1>${meter(p)}</div></div>
 ${navigation(p, page)}${page === "rewards" ? rail(p, rewards) : quests(p, page, rewards)}</section>`;
}
export function xpResult(before: Pass, p: Pass) {
  const level = lv(p),
    up = level > lv(before);
  const unlocked = rewardList().slice(lv(before), level);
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
          `<div class="unlockArt">${illustration(r)}</div><p>${l("無料報酬", "Free reward", "무료 보상")}　${format(r)}</p>`,
      )
      .join("");
  return { title, body };
}
