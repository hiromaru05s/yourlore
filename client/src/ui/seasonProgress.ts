import { sigil as icon } from "./nocturne/sigil";
import { dial } from "./nocturne/dial";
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
  premiumPreview,
  seasonTitle,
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
  return `<div class="passMeter"><div><strong>Lv. <b>${lv(p)}</b></strong><span>${full ? "MAX" : (p.xp % 100) + " <i>/ 100 XP</i>"}</span></div><progress class="lds-progress" value="${full ? 100 : p.xp % 100}" max="100" aria-label="${l("レベル進捗", "Level progress", "레벨 진행도")}"></progress></div>`;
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
        "passTab",
        `aria-label="${label}" aria-pressed="${key === page}"`,
      );
    })
    .join("");
  return `<div class="lds-tabs passTabs" role="group" aria-label="${premiumName()}">${tabs}</div>`;
}
function bar(value: number, max: number, label: string) {
  return `<div class="line" role="progressbar" aria-label="${label}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="${max}"><i style="width:${(value * 100) / max}%"></i></div>`;
}
function level(p: Pass, round: boolean) {
  const full = p.xp >= maxPassXP,
    value = full ? 100 : p.xp % 100;
  const detail = full ? "MAX" : value + " / 100 XP";
  if (round)
    return `<div class="spire"><div class="dialLevel">${dial(60)}<svg class="arc" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="35" pathLength="100" stroke-dasharray="${value} 100"/></svg><div>Lv.<b>${lv(p)}</b><small>${detail}</small></div></div></div>`;
  return `<div class="level"><div><span>Lv. <b>${lv(p)}</b></span><small>${detail}</small></div>${bar(value, 100, l("レベル進捗", "Level progress", "레벨 진행도"))}</div>`;
}
function rail(p: Pass, rewards: Reward[]) {
  const available = claimable(p);
  function tile(r: Reward) {
    if (r.type === "empty")
      return `<div class="wBlank emptyReward" aria-label="${r.name}">—</div>`;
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
      `<div>${r.type === "item" ? icon(r.symbol) : `<img src="/art/lounge/icons/shard-${r.type}.svg" alt="">`}</div><b>${r.type === "item" ? r.short : "× " + r.n}</b><i>${ready ? l("受取", "Claim", "수령") : icon(got ? "check" : "lock")}</i>`,
      "wPrize l" + Number(r.paid) + (got ? " got done" : ready ? " ready" : ""),
      `aria-label="${label}" title="${label}"`,
    );
  }
  const current = Math.max(1, lv(p));
  const cols = freeTrack
    .map(
      (_, i) =>
        `<div class="column ${i + 1 === current ? "now current" : i + 1 < current ? "past" : ""}"><small>Lv. ${i + 1}</small>${tile(rewards[i])}${tile(rewards[i + freeTrack.length])}</div>`,
    )
    .join("");

  const jumps = freeTrack.map((_, i) => i + 1);
  return `<div class="rail wTrack"><div><select class="levelJump" aria-label="${l("レベルに移動", "Go to level", "레벨 이동")}"><option value="">Lv. ${current}</option>${jumps.map((n) => `<option value="${n}">Lv. ${n}</option>`).join("")}</select><b>${names()[0]}</b><b class="l1">${p.premium ? "" : icon("lock")}${names()[1]}</b></div><div class="wStrip scrollx">${cols}</div></div>
`;
}
export function passQuestLabel(q: PassQuest) {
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
        "デイリー報酬を" + n + "回受け取る",
        "Claim " + n + " daily rewards",
        "일일 보상 " + n + "회 수령",
      ),
    ],
  }[q.kind];
  return {symbol, title};
}
function entry(q: PassQuest, full: boolean, paid: boolean, locked: boolean) {
  const n=q.target;
  const {symbol,title}=passQuestLabel(q);
  const ready = !locked && !full && readyForXP(q);

  const done = q.progress >= n;
  const state = q.claimed
    ? icon("check") + l("受取済み", "Claimed", "수령 완료")
    : full
      ? "MAX"
      : (locked ? icon("lock") : "") +
        (done ? l("達成", "Done", "달성") : l("進行中", "Active", "진행 중"));
  const action = ready
    ? button(
        "passXP:" + q.kind + (paid ? ":paid" : ""),
        l("受け取る", "Claim", "수령"),
        "lds-button wGet",
        `data-variant="secondary" data-size="sm" aria-label="${names()[Number(paid)]} ${title} +${q.xp} XP"`,
      )
    : `<span class="wState">${state}</span>`;
  return `<div class="wRow${done ? " done" : ""}${q.claimed ? " got" : ""}"><div class="badgeMark">${icon(symbol)}</div><div class="desc"><b>${title}</b><div>${bar(q.progress, n, title)}<small>${q.progress} / ${n}</small></div></div><div class="wXP">+${q.xp} <small>XP</small></div>${action}</div>`;
}
function group(p: Pass, period: QuestPeriod, paid: boolean) {
  const order = { duels: 0, dailies: 1, days: 2 };
  const list = [...p.quests[period][paid ? "paidItems" : "items"]].sort(
    (a, b) => order[a.kind] - order[b.kind],
  );
  const locked = paid && !p.premium;
  const rows = list
    .map((q) => entry(q, p.xp >= maxPassXP, paid, locked))
    .join("");
  return `<section class="group l${Number(paid)}"><div class="laneHead"><h2>${icon(paid ? (locked ? "lock" : "unlock") : "star")}${names()[Number(paid)]}</h2><span>${list.filter((q) => q.progress >= q.target).length} / ${list.length} ${l("達成", "done", "달성")}</span></div>${rows}</section>`;
}
function claim(p: Pass, page: PassTab) {
  const rewards = page === "rewards";
  const list = rewards
    ? []
    : p.quests[page].items.concat(p.premium ? p.quests[page].paidItems : []);
  const amount = rewards
    ? claimable(p).length
    : Math.min(
        maxPassXP - p.xp,
        list.filter(readyForXP).reduce((s, q) => s + q.xp, 0),
      );
  const summary = rewards
    ? l(amount + " 件", amount + " items", amount + "개")
    : "+" + amount + " <small>XP</small>";
  const text = rewards
    ? amount
      ? l("報酬を一括受取", "Claim all", "보상 모두 받기")
      : l("受取可能な報酬なし", "No rewards ready", "수령할 보상 없음")
    : amount
      ? l("XPを一括受取", "Claim XP", "XP 모두 받기")
      : p.xp >= maxPassXP
        ? "MAX"
        : l("受取可能なXPなし", "No XP ready", "수령할 XP 없음");
  return `<div class="claim"><strong>${amount ? summary : ""}</strong>${button(rewards ? "bp:all" : "passXP:all", text, "lds-button wClaim", 'data-variant="primary" data-size="lg" ' + (amount ? "" : "disabled"))}</div>`;
}
function promotion(p: Pass) {
  if (p.premium)
    return `<div class="promo"><div class="paid">${icon("check")}${l("解放済み", "Unlocked", "해제됨")}</div>${button("offer", l("特典を見る", "View perks", "혜택 보기"), "lds-button unlock", 'data-variant="secondary" data-size="lg"')}</div>`;
  const { count, amount } = premiumPreview(p);
  const gain = amount
    ? `<div class="bonus"><div><strong>${l("解放で受取可能", "On unlock", "해제 시 수령")}</strong><small>${l("日・週 合計 " + count + " 件達成", count + " quests", "일일·주간 " + count + "개 달성")}</small></div><b>+${amount} <small>XP</small></b></div>`
    : "";
  return `<div class="promo">${gain}${button("bp:order", premiumName() + l("を見る", " details", " 보기"), "lds-button unlock", 'data-variant="secondary" data-size="lg"')}</div>`;
}
export function passProgress(p: Pass, page: PassTab) {
  const rewards = page === "rewards";
  const deadline = rewards
    ? l("全55レベル", "55 levels", "총 55레벨")
    : icon("loop") +
      (page === "daily"
        ? l(
            "毎日 0:00 更新（日本時間）",
            "Daily 00:00 JST",
            "매일 0시(KST) 갱신",
          )
        : l(
            "毎週月曜 0:00 更新（日本時間）",
            "Mondays 00:00 JST",
            "매주 월요일 0시(KST) 갱신",
          ));
  const view = rewards
    ? `<div class="rewardBox pass-panel">${level(p, false)}${rail(p, rewardList())}</div>`
    : `<div class="altar pass-panel">${group(p, page, false)}${level(p, true)}${group(p, page, true)}</div>`;
  return (
    button(
      "bp:help",
      icon("help") + l("パスについて", "Pass info", "패스 안내"),
      "guide",
    ) +
    `<section id="wish" class="passProgress lds-nocturne ${rewards ? "prizes" : "quests"}">
 <div class="skyline">${navigation(p, page)}<div class="season"><small>${icon("star")} SEASON 01 ${icon("star")}</small><h1>${seasonTitle()}</h1></div><div class="deadline">${deadline}</div></div>
 ${view}<div class="bottom">${claim(p, page)}${promotion(p)}</div></section>`
  );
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
