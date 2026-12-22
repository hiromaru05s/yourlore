// Only bind authored menu labels. Never translate player names, search values or card text.
const labels = {
  モード選択に戻る: ['Back to modes', '모드 선택으로'],
  ショップ: ['Shop', '상점'],
  ブルーシャード: ['Blue Shards', '블루 샤드'],
  オレンジシャード購入: ['Buy Orange Shards', '오렌지 샤드 구매'],
  'オレンジシャードの販売は準備中です。': ['Orange Shards are not yet available for purchase.', '오렌지 샤드 판매를 준비 중입니다.'],
  オレンジシャード: ['Orange Shards', '오렌지 샤드'],
  プレゼント: ['Gifts', '선물'],
  プロフィール: ['Profile', '프로필'],
  設定: ['Settings', '설정'],
  フレンドリスト: ['Friends', '친구 목록'],
  フレンド: ['Friends', '친구'],
  フレンド内検索: ['Find friends', '친구 검색'],
  フレンド追加: ['Add friend', '친구 추가'],
  フレンドリストを閉じる: ['Close friends', '친구 목록 닫기'],
  '名前・IDで検索': ['Name or ID', '이름 또는 ID 검색'],
  全員: ['All', '전체'],
  オンライン: ['Online', '온라인'],
  オフライン: ['Offline', '오프라인'],
  追加済み: ['Added', '추가됨'],
  'LORE で対戦中': ['In a duel', '대전 중'],
  この分類には誰もいません: ['No friends here', '친구가 없습니다'],
  一致するフレンドがいません: ['No matching friends', '검색 결과가 없습니다'],
  フレンドを追加するとここに表示されます: [
    'Add a friend to see them here',
    '친구를 추가하면 여기에 표시됩니다',
  ],
  回帰遊戯: ['Return of LORE', '회귀유희'],
  旅を選ぶ: ['Expedition', '여행 선택'],
  対戦を選ぶ: ['Choose duel', '대전 선택'],
  シーカー手帳: ['Seeker journal', '시커 수첩'],
  手帳を閉じる: ['Close journal', '수첩 닫기'],
  アカウントに自動保存: ['Saved to your account', '계정에 자동 저장'],
  最初から: ['New journey', '처음부터'],
  このクラスはロック中です: ['This class is locked', '잠긴 클래스입니다'],
  中断中の旅なし: ['No journey in progress', '진행 중인 여행 없음'],
  '第一境域　灯の消えた街道': ['Region 1 · The Unlit Road', '제1경계 · 불 꺼진 가도'],
  記録: ['Records', '기록'],
  運命のマス: ['Map key', '운명의 칸'],
  '旅の記録を、次の始まりへ。': ['Records for your next journey', '다음 여정을 위한 기록'],
  交友録: ['Directory', '친구록'],
  肖像回廊: ['Portraits', '초상화'],
  図鑑: ['Codex', '도감'],
  旅の記録: ['Journey log', '여행 기록'],
  拠点へ戻る: ['Back to camp', '거점으로'],
  最新の記録を読み込む: ['Load latest save', '최신 기록 불러오기'],
  HOMEへ戻る: ['Return home', '홈으로'],
  このブラウザに自動保存: ['Saved in this browser', '이 브라우저에 자동 저장'],
  戻る: ['Back', '뒤로'],
  画面を広げる: ['Expand', '화면 확대'],
  閉じる: ['Close', '닫기'],
  クライアント設定: ['Client settings', '클라이언트 설정'],
  ホームの意匠: ['Home style', '홈 디자인'],
  図鑑と保存庫: ['Codex & Archive', '도감과 보관소'],
  旅から持ち帰ったカードとレリックを見よう: ['Browse the cards and relics you brought home', '여행에서 가져온 카드와 유물을 확인하세요'],
  '旅から持ち帰ったカードとレリックは図鑑に登録されます。回帰遊戯の拠点から図鑑と保存庫を開けます。': [
    'Cards and relics you bring back are recorded in the Codex. Open the Codex and Archive at your Return of LORE camp.',
    '여행에서 가져온 카드와 유물은 도감에 등록됩니다. 회귀유희 거점에서 도감과 보관소를 열 수 있습니다.',
  ],
  回帰遊戯を開く: ['Open Return of LORE', '회귀유희 열기'],
  自動切り替えを一時停止: ['Pause slideshow', '자동 전환 일시 정지'],
  自動切り替えを再開: ['Resume slideshow', '자동 전환 재개'],
  星降る特集: ['Starlit feature', '별빛 특집'],
  ひとりで冒険: ['Solo adventure', '혼자 모험하기'],
  対戦: ['Duel', '대전'],
  'オンライン・BOT戦': ['Online or BOT', '온라인 · BOT 대전'],
  '告知・イベント': ['News & Events', '공지 · 이벤트'],
  星降る書庫: ['Starlit Archive', '별이 내리는 서고'],
  シーズンパス: ['Season pass', '시즌 패스'],
  'クエストを達成して、追加XPを獲得しよう': ['Complete quests for extra XP', '퀘스트를 완료하고 추가 XP를 획득하세요'],
  詳しく見る: ['Details', '자세히 보기'],
  シーズンパスを開く: ['Open season pass', '시즌 패스 열기'],
  選択画面に戻る: ['Back to modes', '모드 선택으로'],
  'シーズンパスのデイリー・ウィークリーを達成して、追加XPを獲得。進捗は対戦HOMEの「パス」で確認できます。': [
    'Complete daily and weekly quests for extra XP. Check your progress under Pass on the Duel home screen.',
    '시즌 패스 일일 및 주간 퀘스트를 완료하고 추가 XP를 획득하세요. 대전 홈의 패스에서 진행 상황을 확인할 수 있습니다.',
  ],
  選び手の卓: ['Seeker table', '선택자의 탁자'],
  双葉の記録: ['Twin leaves', '두 잎의 기록'],
  フレンド欄: ['Friends panel', '친구 패널'],
  元の一覧: ['List', '목록'],
  'Ⅰ　肖像回廊': ['Ⅰ Portraits', 'Ⅰ 초상화'],
  'Ⅱ　交友録': ['Ⅱ Directory', 'Ⅱ 친구록'],
  'Ⅲ　3列表示': ['Ⅲ Grid', 'Ⅲ 3열 보기'],
  ホームの動き: ['Home motion', '홈 모션'],
  メニューの効果音: ['Menu sounds', '메뉴 효과음'],
  ゲーム設定: ['Game settings', '게임 설정'],
  友達を招待: ['Invite friends', '친구 초대'],
  お問い合わせ: ['Support', '문의'],
  遊び方: ['How to play', '게임 방법'],
  '表示設定はこのブラウザに、ログイン中の旅の進行はアカウントに保存されます。': [
    'Display settings stay in this browser. Signed-in expedition progress is saved to your account.',
    '화면 설정은 이 브라우저에, 로그인 중 여행 진행도는 계정에 저장됩니다.',
  ],
  '五つの境域を巡り、集めたカードで戦う。': [
    'Explore five regions and fight with the cards you find.',
    '다섯 경계를 여행하고 모은 카드로 전투하세요.',
  ],
  '持ち帰った記録は、次の旅へ。': [
    'Bring your records into your next journey.',
    '가져온 기록은 다음 여행으로 이어집니다.',
  ],
  人間の旅: ['Human expedition', '인간의 여행'],
  '続きから ／ 最初から': ['Continue / Restart', '이어하기 / 다시 시작'],
  旅の編成を選ぶ: ['Choose loadout', '편성 선택'],
  準備中: ['Coming soon', '준비 중'],
  旅の回数: ['Journeys', '여행 횟수'],
  回: ['', '회'],
  人間ポイント: ['Human points', '인간 포인트'],
  旅のデッキ: ['Journey deck', '여행 덱'],
  出発時のデッキ: ['Starting deck', '출발 덱'],
  保存庫: ['Archive', '보관소'],
  アンロック: ['Unlocks', '해금'],
  '人間の旅　·　第一境域': ['Journey · Region 1', '여행 · 제1경계'],
  続きから: ['Continue', '이어하기'],
  拠点: ['Camp', '거점'],
  デッキ: ['Deck', '덱'],
  持ち物: ['Inventory', '소지품'],
  旅の設定: ['Journey settings', '여행 설정'],
  キャンセル: ['Cancel', '취소'],
  全体マップ: ['Full map', '전체 지도'],
  マスの一覧: ['Map key', '범례'],
  '旅の記録を保存しています…': ['Saving journey…', '여행 저장 중…'],
  再読み込み: ['Reload', '새로고침'],
  旅の記録を同期できませんでした: ['Could not sync your journey', '여행을 동기화할 수 없습니다'],
};
export const label = (key) => {
  const lang = document.documentElement.lang;
  return lang === 'ja' || !Object.hasOwn(labels, key) ? key : labels[key][lang === 'ko' ? 1 : 0];
};
const originals = new WeakMap();
export function localize(root) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const bind = (node) => {
    const key = originals.get(node) ?? node.nodeValue.trim();
    if (!Object.hasOwn(labels, key)) return;
    originals.set(node, key);
    node.nodeValue = label(key);
  };
  while (walker.nextNode()) bind(walker.currentNode);
  for (const element of root.querySelectorAll('[aria-label],[title],[alt],[placeholder]')) {
    for (const attr of element.attributes)
      if (['aria-label', 'title', 'alt', 'placeholder'].includes(attr.name)) bind(attr);
  }
}
