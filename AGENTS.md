# LORE animation work

アニメーション・VFXの新規制作／改修では、着手前に以下を読むこと。

- `docs/animation-quality-benchmark.md` — ユーザー承認の最低遵守品質。「銀紋の流墨」（2026-09-27 rich試作の②）が基準。
- `docs/vfx-art-direction.md` — Toonの造形、可読性、既存指定。

カード表面・物質変化・動作を一体にする。独立した粒や環の装飾だけで品質を満たしたとしない。連続再生と実盤面で比較し、機能テストの成功と見た目の品質判断を分けて報告する。

# LORE menu design

HOME・デッキ・カード・ランキング・フレンド・ショップ・遊び方など、対戦画面以外のUIを制作／改修するときは `docs/menu-design-insights.md` を先に読む。下ナビの採用基準、実例研究、未承認案の区別を共有する。世界観は `docs/world-bible.md` に従う。

# LORE Design System 1.1

メニュー・モード選択・回帰遊戯の操作面では `docs/design-system.md` を読み、対戦メニューは Nocturne、共通部品は `client/expedition/client/porcelain-theme.css` と `design-system.css` を使う。半角数字には `client/src/styles/numerals.css` の LoreDigits を使う。旧版の蒼銀の面取り・隅のしるしの適用範囲は `docs/default-ui-design.md` で確認する。対戦盤面・カード・決着・専用演出はそれぞれの仕様を維持する。

共通部品の追加時は `npm run design:catalog` から操作例を確認し、仕様と検証を更新する。作業前に最新のリモート main、作業ブランチと差分、実際に使用するアセットを照合する。プレビューでは起動元と読み込んだ素材を再確認する。

# LORE ブランドアイコン

2026-12-16 採用。LORE をシンボル単体で示すときは、全媒体で B「双月」`client/public/art/brand/lore-icon-twin-moons.png` に統一する。制作・改修前に [ブランド仕様](docs/brand.md) を確認し、承認済み原画をそのまま使う。ゲーム名を読む場所では 2026-12-25 採用のフルロゴ 01「縦長の星」を使う。
