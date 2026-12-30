# LORE のブランドアイコンとフルロゴ

2026年12月16日、ユーザーが「羅針盤の瞳」の派生案 B **「双月」** を公式アイコンに採用。水色の瞳を囲む白銀の二つの三日月と、瞳の中心の白い菱形が目印。ゲーム本体、試作、告知、SNS、配布資料で共通の原画を使う。

2026年12月30日、フルロゴに G01「双月」を採用。白銀の文字と水色・藍の面取りに合わせ、O は双月の三日月と瞳、中央の白い菱形を一体で描いている。[採用原画](../client/public/art/brand/lore-logo-transparent.png)は 2179 × 721 px、表示用 WebP は 720 × 238 px。回帰遊戯の「Return of LORE」通常版と明背景版にも同じ G01 を使用する。単体アイコンには従来の双月の原画を引き続き使う。

| 表示するもの | 素材 | 使用例 |
| --- | --- | --- |
| <img src="../client/public/art/brand/lore-icon-twin-moons.png" width="84" alt="双月"> | [公式アイコン原画（透過PNG）](../client/public/art/brand/lore-icon-twin-moons.png) | アプリアイコン、SNSのプロフィール画像、LOREを示す小さなマーク |
| <img src="../client/public/art/brand/lore-icon-twin-moons-64.png" width="32" alt="双月の縮小版"> | [タブ用の正方形版（64 × 64）](../client/public/art/brand/lore-icon-twin-moons-64.png) | ブラウザの favicon。設定先は `client/index.html` |
| <img src="../client/public/art/brand/lore-logo-transparent.webp" width="150" alt="LORE"> | [フルロゴ](../client/public/art/brand/lore-logo-transparent.webp) | ゲーム名を読ませるログイン画面、モード選択、共通ヘッダー、ショップ |

## 実装と書き出し

- クライアントから原画を使う場合は `/art/brand/lore-icon-twin-moons.png` を参照する。原画は 1254 × 1254 px。正方形の枠では `object-fit: contain` で中央に配置し、右上と左下に伸びる三日月の先端まで収める。円形に切り抜かれる媒体では外側に余白を取る。
- 別サイズが必要なら原画から縦横比を維持して縮小する。白銀の輪郭が背景に溶ける場合は濃紺の背景を敷く。原画の配色・形状は維持し、再生成やフルロゴの「O」の切り抜きは行わない。
- 初回の「羅針盤の瞳」と派生案 A・C は比較用。制作時はこのページの原画を参照する。
- 下ナビなどの操作アイコン、対戦・ランクの紋章、カード裏面、キャラクターやプレイヤーのアバターはそれぞれの役割と採用済みデザインを維持する。

## 初期スリーブ「双月・白」「双月・黒」（2026-12-28 採用）

両方とも全員に初期配布し、ガチャの排出数には含めない。未指定は白。デッキの既存選択を引き継ぐため、白は `default`、黒は `sleeve:indigo-eye` の保存IDを維持する。

- [双月・白](../client/public/frames/sleeve_default.png) は白地専用のB案。三日月と目の輪郭を黒くし、水色の瞳・黒い瞳孔・白い菱形を残す。この配色の適用範囲は白スリーブのみ。
- [双月・黒](../client/public/frames/sleeve_indigo_eye.png) は公式アイコンの配色を維持する。単体アイコンの原画は変更しない。
- 表面と同じ幅400・高さ625の比率で、外側の濃い線と銀帯は表面の115%。外周の角半径は15。表示用WebPはそれぞれ原画と同じ場所に置く。
