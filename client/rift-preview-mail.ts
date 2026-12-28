// This preview is deliberately offline. All mutations belong to this tab.
const day = 86400000,
  now = Date.parse('2026-12-28T18:30:00+09:00');
const rows = [
  ['図書館からの贈り物', 'ビブリオン図書館へようこそ。\n旅の始まりに、ブルーシャードをお贈りします。', 3000],
  ['毎日のログインボーナス', '', 10000],
  [
    '今週の対戦報酬',
    '今週も対戦にご参加いただき、ありがとうございました。\n来週も図書館でお会いしましょう。',
    1200,
  ],
  [
    'ランク昇格のお祝い',
    'ゴールドへの昇格、おめでとうございます！\n新しいランクでの活躍を楽しみにしています。',
    2000,
  ],
  ['アップデート記念', '新たな一章の公開を記念して、プレゼントをお届けします。', 800],
  ['メンテナンスのお礼', 'ご協力ありがとうございました。', 500],
  ['シーズン報酬', 'シーズンの対戦報酬をお届けします。', 1500],
] as const;
const items = rows.map(([title, body, amount], i) => ({
  id: String(i),
  title,
  body,
  amount,
  kind: i === 1 ? 'daily-login' : null,
  createdAt: now - (i * 22 + 3) * 3600000,
  readAt: i < 3 ? 0 : now,
  claimedAt: i > 4 ? now : 0,
  expiresAt: i === 1 ? 253402300799999 : now + (14 - i) * day,
}));
let credits = 18240;
export function addBlue(n: number) {
  return (credits += n);
}
export const api = {
  async gifts() {
    const pending = items.filter((g) => !g.claimedAt);
    return {
      items: structuredClone(items),
      now,
      pendingCount: pending.length,
      pendingAmount: pending.reduce((s, g) => s + g.amount, 0),
      unreadCount: pending.filter((g) => !g.readAt).length,
    };
  },
  async readGift(id: string) {
    items[+id].readAt = now;
  },
  async claimGifts(id?: string) {
    let amount = 0;
    for (const g of items)
      if (!g.claimedAt && (id === undefined || id === g.id)) {
        amount += g.amount;
        g.claimedAt = now;
      }
    credits += amount;
    return { credits, amount };
  },
};
