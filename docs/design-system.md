# LORE Design System 1.1

対戦メニューの Nocturne と白青の共通部品を掲載する。1.1 では対戦HOMEの見出しと半角数字の書体を定め、[書体見本](https://yourlore.xyz/design-system#type)に残高、銀枠カード、リフト枚数を追加した。カタログ内の数値、装備、ランク表示はテストデータで、ゲームの調整値や新しい販売仕様を定めない。

## 対戦メニューの Nocturne 適用範囲（2026-12-25）

対戦メニューは白文字と水色の選択線を半透明の濃紺に重ねる。通常の決定は白、押下中は青、削除と対戦確認の NO は赤。起動時は準備完了後の入力で対戦HOMEに入る。双景のモード選択とその専用演出は休止中。アカウント欄、フレンド、操作部と設定を同じ配色にする。回帰遊戯の中、対戦盤面、カードの印刷面、専用演出は各画面の仕様を維持する。

- [画面の判定](../client/src/ui/nocturne/live.ts)を通じて、[HOMEのヘッダーと下ナビ](../client/src/ui/nocturne/home.ts)を各メニューで表示し続ける。下ナビは[09「白刃」](../client/src/ui/nocturne/whiteblade.css)を使う。濃紺の帯に、現在地を白い面と紺の文字で表示する。右下の4本線は位置を固定する。ほかの項目はどのページでもホバーまたはキーボードフォーカス時に帯の上へ名前を出す。動きの軽減時は静止表示する。中央は実測した上下の高さを除いた領域を使う。戻る操作やカードリストへの切替は[ページ内の操作列](../client/src/ui/nocturne/archiveChrome.ts)に置く。ショップとパスは固有のタブと購入操作を維持し、共通の残高ボタンからショップの説明を開く。
- [戦歴・ランキング・フレンドなど](../client/src/ui/nocturne/menus.css)、[ショップ・パス](../client/src/ui/nocturne/market.css)、[ポップアップ](../client/src/ui/nocturne/sheets.css)、[カード詳細](../client/src/styles/cardInspection.css)、[共通フレーム](../client/expedition/client/nocturne.css)が個別の適用先。既存の白青の部品と競合する指定は midnight レイヤーに限定する。
- [画面遷移テスト](../tests/nocturne5-live.mjs)は LORE_TEST_ORIGIN にプレビューの URL、PLAYWRIGHT_MODULE に Playwright のモジュールパスを指定して実行する。アカウント・戦績・在庫はテストデータを使う。旧ナビの重複、言語変更、ダイアログ、購入前までの導線を確認する。

[配色](https://yourlore.xyz/design-system#palette)では対戦メニューの Nocturne と白青の Porcelain を分けて掲載する。共通テーマ内の `--moon-ink` は RGB の3成分なので `rgb(var(--moon-ink) / var(--moon-medium))` のように透明度と組み合わせる。文字には `--moon-white`、選択中の強調には `--moon-ice` を使う。

## 開く

[本番カタログ](https://yourlore.xyz/design-system) は直接 URL で開ける。ローカルではリポジトリ直下で初回は `npm ci`、次に `npm run design:catalog`。ブラウザーで [カタログ](http://127.0.0.1:5274/design-system.html) が開く。左の目次で項目を選び、狭い幅では左上の本を押す。色・余白・書体をクリックすると CSS 変数、操作アイコンを押すと SVG をコピーできる。HTML 欄は表示中のマークアップを示す。動作の接続には [共通関数](../client/src/ui/designSystem.ts) と [操作例](../client/src/dev/designSystem/catalog.ts) を参照。

上部で日本語・英語・韓国語、動き、効果音を切り替えられる。言語はこのページだけで切り替わり、ゲーム設定・アカウント・報酬・進行状況を書き換えない。音は初期 OFF。OS の動きの軽減とゲームの消音を優先する。

## 適用範囲

| 場所 | 主な参照先 | 使い方 |
| --- | --- | --- |
| 対戦HOME | [HOME](../client/src/ui/nocturne/home.ts)・[ヘッダー](../client/src/ui/nocturne/player.css) | ログイン後の入口。原画に濃紺の半透明面と白い見出しを重ね、選択中の項目を水色で示す |
| モード選択（休止中）とアカウント欄 | [index](../client/expedition/client/index.html)・[dualScene](../client/expedition/client/dualScene.css)・[modeClient](../client/src/ui/modeClient.ts) | 既存の左右イラスト、双月、フルロゴ、共通ヘッダーを維持。設定は共通入力とスイッチ |
| メニュー | [porcelain](../client/src/styles/porcelain.css) | 白い情報面、濃紺の本文、選択線。既存ページには互換用セレクター、新規 UI には共通クラス |
| 回帰遊戯 | [操作面](../client/expedition/src/porcelain.css) | 戦闘外の操作と説明。背景・立ち絵・イベント構図・銀閃・銀扇はそのまま使う |
| カード、対戦、結果 | [cardView](../client/src/ui/cardView.ts)・[対戦寸法](../client/src/styles/tokens.css)・[専用表示](default-ui-design.md) | 実際のカード描画、盤面の物質感、END TURN、勝敗表示を維持。白青の操作面をカードに重ねない |
| ログイン等の対象外 | [既存仕様](default-ui-design.md) | 既存の描画範囲を維持。白青の拡張時は背景と文字をセットで検証 |

[ブランド](brand.md)・[メニューの採用判断](menu-design-insights.md)・[世界観](world-bible.md) に従う。シンボルは双月の原画、ゲーム名はフルロゴ。機能アイコンには [icons.mjs](../client/expedition/client/icons.mjs) の 24×24、線幅 1.55、丸い端・接合、currentColor を使う。標準表示 20px、操作範囲 40px。図柄のみの操作にはアクセシブルな名前を付ける。ランク紋章やナビ専用原画は変更しない。

## 操作アイコン・通貨・ランク
- 対戦HOMEは左上にクエスト・パス・アチーブメント・メール、右上に残高・遊び方・設定を置く。通知がある操作には橙色の菱形を添える。下ナビはホーム・カード・ショップ・ランキングの順。5モードと下ナビは選択中の面に反射を通す。
- [HOMEの4パネル](../client/src/ui/nocturne/flash/controller.ts)は画面内で切り替える。右の白い面は[02](../client/src/ui/nocturne/flash/whiteFolio.css)を採用。16:9のPC表示では左辺を垂直から10°傾け、右端を固定して本文を画面幅の2.4%だけ左へ広げる。右下に下ナビと同じ4本線を置く。上の4項目はホバーで小さな弧状の光を左右に広く配置。キーボードフォーカス時は下線も添える。押下時は一度沈んで跳ねる414msの動きをアイコンに付け、約90msで光を引き寄せ、円形の光とともに開き、360msで選択中の光に移る。反射と左から右へ白く埋める押下表現はパネル内の操作ボタンだけに適用する。再選択、Esc、背面の外側のクリックまたはタップで閉じる。斜めの左端まで背面に含め、ポインター移動だけでは閉じない。開いている間は左ナビをアイコンと小さな白い選択面に畳む。
- HOMEはアチューンが水晶化を選ぶ直前、世界線を観測していたリフトの内側。[起動演出](../client/src/ui/nocturne/riftOpening.ts)ではASUCRAFT表示中に星雲を先読みし、[四芒星・流星・銀雪](../client/src/ui/nocturne/skyLights.ts)を重ねる。オーロラと双月の背面光は置かない。横バーの10%から100%まで[外縁から中央へ亀裂がつながり](../client/src/ui/nocturne/riftFracture.ts)、中央へは18本のうち6本だけが届く。ほかは細くなって途中で止まり、中心に小さな輪を作らない。クリック後に分離する破片の形は共通。裂け目に段差と透過光が現れる。双月の瞳付近から[中央の光](../client/src/ui/nocturne/riftLight.ts)が漏れ、6本の亀裂に沿って強弱をつけて広がる。外側の光源を円形に並べない。ASUCRAFTの黒い幕の裏で星空を準備し、原画の双月に青銀と薄紫の半透明の反射を施してバーと同時に表示する。60%付近まで輪郭を保ち、[双月の内側と縁が一気に粒にほどけ](../client/src/ui/nocturne/manaDissolve.ts)、65%で空中の粒だけを残す。双月から離れた粒は[背景の銀雪](../client/src/ui/nocturne/skyParticles.ts)の一部。輪郭と内側から放たれ、白い芯が周囲の星と同じ明るさに落ち着く。粒数は双月の直径に合わせ、最大102粒。屈折用の静止面が参照するのは星雲だけ。粒は約2.8〜4.9秒かけて一粒ずつ中心からの波に合わせて揺れる銀雪の軌道に合流し、スタート待機中も漂い続ける。粒の位置と明滅の時刻は破砕後のHOMEにも引き継ぐ。100%でバーが細い光に収束し、薄黒い半透明の細帯に白の補助書体で「クリックでスタート」を表示。クリック、タップ、Enter、スペースで約0.12秒割れ目が強く光る。割れる直前の星空と亀裂の形を[HOMEの水晶](../client/src/ui/nocturne/riftGlass.ts)に渡し、破片と奥の闘技場が同じ空間で動き始める。割れ目から約1.95秒で破片の間を通り抜け、画面外周の星と塵に進行速度に応じた短い光跡を付ける。減速に伴って光跡は消える。操作開始まで約2.07秒。WebGL 2非対応時も[同じ割れ方と速度](../client/src/ui/nocturne/riftBurst.ts)で描く。動きを減らす設定では粒子化と破砕を省く。対戦開始時のロードは既存のまま。水晶は空間の一部であり、操作パネルや選択帯には模様を加えない。
- [5つの破片](../client/src/ui/nocturne/riftGlass.ts)に、闘技場で向き合うリオとラウル、リオとテアの親善戦、ビブリオン全景、八つの玉座、旅の鞄を投影する。初期選択は闘技場。サブ水晶はそれぞれ別の採用原画を映し、ゆっくり回転して視界から流れ去る。Visual Bookの組み合わせはランクマッチから順に R1-P01・R2-L02、R1-L01・KV18-A、R5-O03・R5-F01、R5-M05・GM-16、L08・L12。[視点](../client/src/ui/nocturne/riftPath.ts)は5つの水晶を螺旋状に巡り、見上げと見下ろしを切り替える。上の4項目には別の4枚を使う。連続操作は移動中の視点から次の面へ進む。星雲、遠い破片、近い破片に奥行きに応じた視差を付ける。
- [リフト鉱石](../client/src/ui/nocturne/riftOre.ts)はクライアント起動につき一度だけ抽選。スターライトとメタライト各5%、出現なし90%。当選時は最初のHOME表示後に1回だけ横切る。表示上の演出であり、報酬やカード所持には影響しない。
- [3段の英字](../client/src/ui/nocturne/indigoField.ts)は字間・反復間隔と中央の逆走を維持。5項目の切り替え時は最初の約90msで消え、170〜360msで次の英字を表示。視点がほぼ着く360msを基準に、3行を滑らかに減速しながら等倍に戻す。上から順にランクマッチは115%・90%・125%を400・800・600ms、ノーマルは80%・110%・85%を800・400・600ms、ストーリーは112%・93%・116%を740・620・800ms、リーグ戦は85%・118%・89%を540・740・660ms、バッグは118%・88%・109%を460・640・520ms。塗りのある行だけ明度を引き上げ、破片の奥で字面を緩やかに曲げる。マウスの移動には約100msの時定数で追従し、星空、星、英字、景色、手前の銀雪、反射の順に視差を強める。メニューの当たり判定は視差で動かさない。低減モーション時は即時切替・視差なし。WebGL 2 非対応時も同じ時間配分で画像を重ねて切り替える。水晶自体はクリック対象にしない。
- [閃光](../client/src/ui/nocturne/flash/split.ts)は200msで帯から文字を切り離し、上下に約267msで展開。帯の外は破片の接近が見える。左ナビは四角のフォーカス枠を出さない。上部の4画面ではアイコンと目印の座標・行間を保ち、ホバーまたはキー操作中の1件だけ通常の見出しと英字を元の座標に戻す。開いた右側の[白い台紙](../client/src/ui/nocturne/flash/whiteFolio.css)は背景原画を薄く残し、本文・報酬を濃紺、選択タブを濃紺地に白文字で示す。メールは郵便受付とゼノ、アチーブメントは記録の書庫とスピカ、パスは演習場とヴェラ、クエストはギルドの依頼所と[傭兵ギルドマスター](../client/public/art/home/flash/guildmaster.webp)。カード「MERC_MASTER」の人物は両肩と袖の輪郭を補い、透過グラデーションをかけずに台紙の手前に置く。パスの「詳細」とアチーブメントの「図鑑」から各専用画面に移動する。動きの低減時は移動・分裂を省略する。
- HOMEの「バッグ」は鞄のアイコンから所持品を直接開く。内側にタブは置かず、すべて・スターター・レアスターター・キャラクター・フレーム・背景・スリーブ・エフェクト・フィールド・スタンド・墓地・エモート・勲章で絞り込める。フレームはキャラクターの肖像枠、エフェクトはカード枠と表面加工。スタンドと墓地はセット品も部位ごとに表示する。
- 上段の「アチーブメント」には「実績」「図鑑」の2タブを置く。実績で進捗の確認と報酬の受取、図鑑で未所持分を含む閲覧とカードの保護・分解を行う。エフェクトの収集実績は初期品を除いたカード枠と表面加工の種類を合算し、従来の `frame.unique.*` の達成・受取記録を引き継ぐ。
- 回帰遊戯HOMEの下段は図鑑（開いた本 `book`）と保存庫（収納箱 `archive`）の2つ。クラス選択では左に5クラス、中央に選択中の肖像、右に固有スキル一覧を表示する。右上に枠の拡張と共通ポイント残高を置く。縦画面はクラスと技の2列にする。
- メールはHOME、見出し、空状態、フレンド申請、ログイン、カタログで [開封した手紙](../client/expedition/client/icons.mjs) の `icon('mail')` を共有する。48×48 の塗りの原画を維持し、未読の菱形を別に描く。遊び方と設定は [HOME専用アイコン](../client/src/ui/nocturne/homeParts.ts)を使う。
- 対戦HOMEの残高は [shard](../client/src/ui/nocturne/index.ts)、共通部品は `wallet(amount, 'blue')` と `wallet(amount, 'orange')`。カンマ付き6桁の残高で操作との間隔を確認する。＋は販売開始まで準備中の案内を開く。各色の結晶原画（shard-blue.svg、shard-orange.svg）に `lds-shard` と `data-shard` を指定する。ブルーは credits、オレンジは現行 HOME の表示値を維持。カタログのオレンジ残高は見本で、受け取り操作ではブルーのみ増やす。
- [HOMEの選択](../client/src/ui/nocturne/navPlates.ts)はモードと下ナビで斜めの水色の縁と白い面を共有する。カードタブの「カードリスト」「デッキ編集」は[選択帯](../client/src/ui/nocturne/modeBand.css)を継続。地色の不透明度は16%で右へ薄くし、背景はぼかさない。
- HOMEのランクマッチではホバー時も階級・MMRを表示しない。[ランク紋章](../client/src/ui/menuRank.ts)はランキング・プロフィールで `menuRank(tier)`、順位表の小型表示は第2引数 true。2026-12-22 採用の D「晶刃」は8階級の色と結晶のカット、左右の刃、冠で階級を表す。小型版は細い反射を省き、階級ごとに表示範囲を調整する。階級は [共通規則](../client/src/shared/rank.ts) に従う。対戦開始の両者紹介には同じ小型版、勝敗画面と昇格演出には同じ原画の刃・結晶・冠を動かす[可動版](../client/src/ui/rankEmblem.ts)を使う。

### HOME フレンド操作 02「月影の帯」（2026-12-27 採用）

[フレンド欄の操作メニュー](../client/src/ui/nocturne/friendTools.ts)は、[月と小舟の回廊](../client/src/ui/nocturne/friendMoon.svg)から半透明パネルへつなぐ。[外周と上段の帯](../client/src/ui/nocturne/friendTools.css)は共通の角丸を使い、ホバーやキーボードで選んだ操作に淡い水色を重ねる。選択相手は一覧の青い帯と中央の肖像・名前で示す。プロフィール、メッセージ、対戦申し込みを横に並べ、下段に削除とこの端末での非表示を置く。非表示にしても対戦申し込みは届く。矢印キーで使用可能な操作を移動し、Esc で元の相手に戻る。

### Nocturne ホバーラベル 01「水平線」（2026-12-29 更新）

対戦HOMEと各メニューで共有する右上の「遊び方」「設定」に適用する。[カタログの操作例](https://yourlore.xyz/design-system#icons)と製品で [専用ボタン](../client/src/ui/nocturne/homeParts.ts)・[水平線のスタイル](../client/src/ui/nocturne/utilityHorizon.css)を共有する。

- ホバーまたはキーボードフォーカスで対象の名前をアイコンの下に表示する。下ナビの未選択項目はアイコンの上に表示し、文字と余白は「遊び方」の表示寸法の1.18倍（中）とする。どちらも白地に藍色の文字、太さ800、字間0.03em、傾き10度の角丸タグを使う。発光はアイコンのみ。
- [共通ヘッダー](../client/src/ui/nocturne/home.ts)でタグの範囲だけ表示境界を広げる。アイコンや操作領域は動かさない。
- 操作名はボタンの `aria-label` に設定する。重複する `title` を付けず、表示用の文字は読み上げとポインター操作から外す。タッチでは従来どおり一度のタップで開く。押して表示を固定する機能はカタログだけで使う。
- 一般の補足説明には引き続き `lds-tip` を使う。検証は `LORE_TEST_GAME=1 npm run design:test` でカタログと HOME の両方を確認する。

### メール 03「氷の窓」（2026-12-27 採用）

[メール](../client/src/ui/giftInbox.ts)は共通の半透明パネルの上に[一覧と本文](../client/src/styles/giftInbox.css)を並べる。未選択の行と本文は背景を透明にし、細い区切り線を引く。選択した行はタブと同じ水色の面と細い縁で示す。幅は最大800px。日本語の一覧は件名の下に「12月24日　0:00」の形で日本時間と数量を示し、年は詳細に表示する。未読は橙の菱形。個別受取は半透明、一括受取は白から水色のグラデーション。合計はボタンの外に置く。

画面サイズごとにメールボックスの外枠と位置を固定する。個別受取、一括受取、読み込み中、空の状態、履歴でも同じ大きさを保ち、受取結果やエラーは下部の固定領域に表示する。一覧は件数が減っても5件分の高さを確保する。高さが限られるときは行と余白を詰める。幅620px以下では本文の上に一覧を置く。一覧と長い本文は別々にスクロールする。[ブラウザー試験](../tests/gift-inbox-nocturne.mjs)はテストメール12件で日英韓の初期表示と受取を検証する。

## ボタンとポップアップ（2026-12-27）

[カタログ](https://yourlore.xyz/design-system#buttons)の「報酬プレビュー」で操作できる。プレビューの数量はサンプル。

- [共通ボタン](https://yourlore.xyz/design-system#buttons)は両端を丸くする。小・標準・大、選択中、処理中、無効、未解禁も同じ輪郭にする。閉じる操作は円形。旧来の斜めの面取りは新規のボタンに使わない。
- 対戦メニューでは決定を白から水色のグラデーション、補助を半透明の紺と細枠、戻るを文字と矢印、削除を赤で示す。押下中は青、選択中は水色の縁と薄い青の面。共通部品を暗い面で使う場合は親に `lds-nocturne` を指定する。
- [確認窓](https://yourlore.xyz/design-system#feedback)と設定などの共通ポップアップは、青いガラスを一枚だけ敷く。ガラスの地色は不透明度30%（`--moon-glass-opacity`）、背景のぼかしは5px（`--moon-frost`）。`--moon-glass` を面の背景に使い、文字やアイコンの不透明度は下げない。暗幕にぼかしを重ねない。ぼかし非対応時は地色を濃くする。
- パネルやボタンには多面体の模様や斜めのハイライトを重ねない。選択中の行とタブは淡い水色の面と細い縁で示す。スイッチとスライダーのつまみは白い円にする。
- 更新と閉じるは円形のアイコンボタンを使う。[カタログのボタン・タブ](https://yourlore.xyz/design-system#buttons)に操作例とコピー用HTMLを掲載。半透明の紺の地と細い枠を `button.lds-icon-button` に置き、[actionIcon](../client/src/ui/designSystem.ts) で `refresh` または `close` を描く。ボタンの名前は各言語の `aria-label` に設定する。
- メール右上は左から再読み込み・閉じる。直径36px、画面幅620px以下では32px。[デイリークエスト](../client/src/screens/home.ts)の閉じる操作は42px。[クエスト変更](../client/src/ui/dailyRewards.ts)には `actionIcon('change')` で矢印だけを20pxで表示し、「変更」の文字と回数消費の確認を残す。
- 検証は `LORE_TEST_GAME=1 npm run design:test`。カタログとゲーム内の設定で半透明面を確認し、メールはHOME・見出し・空状態・コピー用SVGを照合する。

## 基礎

[共通トークン](../client/expedition/client/porcelain-theme.css) が値の定義元。[共通スタイル](../client/expedition/client/design-system.css) はそこから読み込む。標準スコープは body の lounge-active、mode-archive、戦闘外の trip-archive。独立プレビューでは lore-design を使う。戦闘のルートに適用しない。

| 用途 | --lore- に続く名前 | 判断基準 |
| --- | --- | --- |
| 面と文字 | paper / ink / muted / rule | 本文と補足は白地でコントラスト比 4.5 以上を確認。rule は装飾用 |
| 操作 | action / accent / selected / focus / on-action | 選択は面と縁、フォーカスは輪郭。主要操作には banner、文字には on-action |
| 状態 | success / warning / danger | 成功、注意、失敗を文章でも表示。赤は削除や失敗に限定 |
| 入力・階層 | field-bg / field-edge / scrim / shadow | 入力下線、暗幕、浮いた面。枠の入れ子を避ける |
| タイトルと節 | display / heading | 28〜40px と 20px。専用の英字演出は title |
| 本文・操作・補足 | body / label / caption | 15px、14px、12px。効果文はカード本体に委ねる |
| 数量 | number / numeric | 銀枠カードと同じ太字斜体。標準 24px、桁揃え。単位と数値を一緒に提示 |
| 余白 | space-1 ～ space-7 | 4・8・12・16・24・32・48px。関連する操作 8〜12、節間 24〜32、外周 gutter |
| 操作サイズ | control-sm / control / control-lg | 密な補助操作 32、標準 40、主要導線 48px。長文は高さを伸ばす |
| 形状 | button-radius / panel-radius / dialog | ボタンは両端を丸くし、パネルは左上・右下が 19px、右上・左下が 4px。確認窓は 480px を目安に可視範囲内へ縮める |

### 共通UIの書体（2026-12-28 採用・C案）

| 表示対象 | 採用書体 | CSS |
| --- | --- | --- |
| UIの見出し、ボタン、入力、モード名 | ヒラギノ角ゴシック 800 | `--lore-interface`、`--lore-ui-strong` |
| 段落、注釈、時刻、HOMEのショートカット・フレンド欄・下ナビの非選択項目、クエストの説明 | 同 600 | `--lore-ui-support`、追加の補足には `.ui-support` |
| モード名の英字副題 | 同 600 | `--lore-home-en`、字間 `--lore-home-tracking`（0.19em） |
| 半角数字 0〜9（全言語） | Exo 2 800 Italic | `LoreDigits`、`--lore-numeric`、`--lore-number` |

[共通書体](../client/src/styles/interfaceType.css)を本体、HOME、カタログ、回帰遊戯で読み込む。デッキ編集の外観欄も Shadow DOM 内で同じ書体を参照する。[書体指定](../client/src/ui/nocturne/homeTypeTokens.css)はヒラギノがない環境向けに可変フォントの Noto Sans JP を同梱し、韓国語では韓国語用の書体を優先する。カード面の名前・数値・傾き・縁取りはカードの描画側に委ねる。

[対戦HOME](../client/src/ui/nocturne/whiteblade.css)のモード名は太さ900。選択行だけ英字副題を出す。

[HOMEのサイズ調整 C案](../client/src/ui/nocturne/homeLayout.css)（2026-12-28 採用）は幅1100px超・高さ560px超の横長画面に適用する。上記の書体調整後を100%として、プロフィールはモード列の左端に合わせて74%、音量は88%、フレンドは80%、残高と右上の操作は82%、クエスト・パス・メールは81%、モードは90%（行の高さは91%）。下ナビは09「白刃」の寸法を使う。共用ヘッダーと下ナビはタブ移動中も同じ配置を保つ。[画面試験](../tests/nocturne5-live.mjs)で確認する。

[HOMEの告知バナー 01「斜めの銀縁」](../client/src/ui/nocturne/homeBanner.css) は、画像を斜めの外枠まで広げ、下にページ数に応じた丸い点を置く。内側の線、見出し、矢印、停止ボタンは置かない。1440×810 では左上が (86, 600)、画像枠は 328×99。画像からパス・クエストを開き、点か左右キーで切り替える。自動送りは7.8秒ごと。ホバー中・フォーカス中・パネル表示中や動きを減らす設定では自動送りを止める。

数字は比較案⑥を採用。HOMEの残高・人数・MMR、[銀枠カード](../client/src/styles/silverCard.css)のコスト・攻撃力・体力、リフト、回帰遊戯で [numerals.css](../client/src/styles/numerals.css) を共有する。[同梱ファイル](../client/public/fonts/card/exo2-digits-800-italic.woff2)は数字10字のみで、端末のローカル書体より先に読む。通常体と斜体の双方を同じ字形に割り当てるため、本文や単位を傾ける必要はない。

- 数値欄は `font: var(--lore-number)`。サイズや行高を個別に指定する場合は `font: italic 800 1em/1 var(--lore-numeric)`。増減する値は `font-variant-numeric: lining-nums tabular-nums` を使う。
- 本文には `--lore-interface` を使う。半角数字だけに `LoreDigits` を適用し、単位や句読点は本文と同じ書体を使う。
- [カタログの文字・余白](https://yourlore.xyz/design-system#type) で全10字、桁区切り、世界樹のコスト10と体力30、リフトの1〜3桁を確認する。自動試験では Chrome が描いたフォント名が `Exo2-ExtraBoldItalic` であることも検証する。

## 組み合わせと状態

| カタログ | 部品と操作 |
| --- | --- |
| [ボタン・タブ](http://127.0.0.1:5274/design-system.html#buttons) | action、lds-button。primary は一つの判断に一つ。secondary は補助、quiet は戻る、danger は削除、icon は名前付き。optionGroup は単一選択のボタングループ。左右キー、Home、End、クリックで選択 |
| [入力・選択](http://127.0.0.1:5274/design-system.html#forms) | lds-field と lds-input はラベル付き。検索、選択、チェック、ラジオ、スイッチ、スライダーはネイティブ操作。失敗時は aria-invalid、説明との関連付け、修正箇所へのフォーカス |
| [通知・ダイアログ](http://127.0.0.1:5274/design-system.html#feedback) | confirmAction は確認・キャンセル・Esc とフォーカス復帰。announcer は status に通知。lds-tip は補足専用でホバー・フォーカス対応。重要な失敗は画面に残して再試行を置く |
| [一覧](http://127.0.0.1:5274/design-system.html#lists) | lds-list、lds-rank、lds-scroll。名前検索と絞り込みの変更で先頭に戻す。現在地には文字と左線、先頭・末尾では該当の送り操作を無効化 |
| [所持状態](http://127.0.0.1:5274/design-system.html#cards) | 未所持、購入可能、残高不足、所持、装備中。購入の確認に対象と金額を明記。装備済みは重複操作を無効化 |
| [報酬](http://127.0.0.1:5274/design-system.html#rewards) | wallet、lds-progress、lds-badge、lds-tag。受取可能 → 確認中 → 受取済み。ゲームではサーバー応答後に残高を反映。R・SR・SSR は演出表示の例。強さや提供割合を意味しない |
| [画面](http://127.0.0.1:5274/design-system.html#layouts) | lds-surface、lds-toolbar、lds-flow、lds-grid、lds-row。ヘッダー、サイド操作、詳細の順。グリッドは 260px を目安に折り返す。例では幅 610px 以下でサイド操作を上へ移す |

通常は静かに表示し、ホバーは明度と文字、押下は減光、選択中は縁と面、キーボードフォーカスは輪郭で区別。無効は disabled と理由の表示、未解禁は鍵と説明、処理中は disabled と aria-busy を併用する。空・読込・成功・失敗を別々の文で示す。タブ移動で操作でき、ダイアログを閉じたら元の場所へ戻れること。英語の長文、韓国語の改行、桁数、狭い幅を確認する。ゲーム用語の翻訳には既存 i18n と loungeText を使う。

```ts
import { action, confirmAction } from './ui/designSystem';
const button = action(labels.remove, 'danger');
button.onclick = async () => {
  const ok = await confirmAction({
    title: labels.confirm, detail: item.name, accept: labels.remove,
    cancel: labels.cancel, danger: true
  });
  if (ok) await removeItem(item.id);
};
container.append(button);
```

## 動き・音

[試聴と再生](http://127.0.0.1:5274/design-system.html#motion)。hover 100ms、press 80ms、tab 180ms、open 240ms、page 320ms、reward 600ms。短い反応には明度と位置を使う。操作完了をアニメーション終端に依存させない。軽減設定では即時に最終状態へ。ゲームの専用演出は [銀紋の流墨](animation-quality-benchmark.md) と [VFX 指針](vfx-art-direction.md) を優先する。

### 対戦HOMEの選択とカードタブの「星の回転」

[04「即応」](../client/src/ui/nocturne/navigationMotion.ts)は選択先を即時に切り替える。選択面は白から淡い水色を経て200msで白に戻る。アイコンは3px浮いて225msで戻る。左の英字は36ms後から215msかけて開き、下ナビの隣接アイコンは170msで収まる。上部パネルを開いても選択を維持する。遊び方・設定はアイコンから離して小さな光を添える。動きの低減時は静止表示する。

カードタブの「カードリスト」と「デッキ編集」は[星の回転](../client/src/ui/nocturne/selectionTurn.ts)を使う。ホバー、キーボードのフォーカス、タッチ用プレビューの切り替えに合わせて、左の星、アイコン、右の飾り、青い帯を動かす。カード送りやデッキ枠の変更では再生しない。項目の決定は演出の完了を待たない。[ブラウザー試験](../tests/home-mode-motion-browser.mjs)で両画面の選択と低減モーションを確認する。

### 対戦HOME の操作音（2026-12-25 採用）

[カタログの「モーション・音」](https://yourlore.xyz/design-system#motion) では、各音を単独で試聴できる。試聴をオンにしてストーリーとリーグ戦の間を移動し、両方を押すと違いを確認できる。ゲームの消音設定を優先する。

| 採用音 | 操作 | 単音 |
| --- | --- | --- |
| H | 左の5項目にマウスまたはキーボードで移動。同じ項目内の移動やタッチ時には鳴らさない | [hover.wav](../client/public/sfx/home-v1/hover.wav)・94 ms |
| ⑪ | 通常のボタンを決定。音量操作は除く | [confirm.wav](../client/public/sfx/home-v1/confirm.wav)・118 ms |
| X2 | 準備中のリーグ戦・オレンジシャード購入、押せないボタンの操作。⑪や従来のクリック音は重ねない | [blocked.wav](../client/public/sfx/home-v1/blocked.wav)・166 ms |

[HOME の音声処理](../client/src/ui/homeFeedback.ts) は親画面の音量、ミュート、音声キャッシュを共有する。鍵や準備中の案内を維持し、消音時も操作できる状態を見分けられるようにする。[ブラウザー検証](../tests/home-feedback-browser.mjs) は LORE_TEST_ORIGIN と PLAYWRIGHT_MODULE を指定して実行する。

その他の[効果音](../client/src/ui/sound.ts) は選択 click、確定 pop、失敗 error、購入 buy、通貨 coin。HOME 以外の通常メニューは委譲済みクリック音を二重に登録せず、ホバーでは鳴らさない。短い連打、非表示、消音、音源未取得でも操作が成立すること。

## 変更と検証

1. 最新 main と作業差分、実際の読み込み経路を確認。共通値はトークン、再利用する形は共通クラス、固有の構図は各画面に置く。互換 CSS の上書きを追加する前に競合元を除外する。
2. 仕様、操作例、検証を同じ変更に含める。互換修正はパッチ、既存の使い方を保つ追加はマイナー、削除・意味の変更はメジャー更新とし、移行先を明記する。
3. `npm run typecheck` と `npm run design:build`。通常の製品ビルドも [カタログ](https://yourlore.xyz/design-system) を独立したページとして出力する。ゲーム内のナビには表示しない。Chrome と Playwright を用意し、必要なら PLAYWRIGHT_MODULE でモジュールの絶対パスを指定する。
4. 開発サーバーに対して `npm run design:test`。12 項目 × 日英韓 × 1360/768/390/320px の横あふれ、配色、操作と画面遷移を検査する。結果画像は LORE_TEST_OUT または /tmp/lore-design-system に保存。
5. 結合確認は `npm --workspace client run preview -- --host 127.0.0.1 --port 5275 --strictPort` を起動し、別端末で `LORE_TEST_ORIGIN=http://127.0.0.1:5275 LORE_TEST_GAME=1 npm run design:test`。テスト用の API 応答で実画面を確認。対戦HOMEとデッキの確認には `tests/nocturne5-live.mjs` も使う。画像で文字、選択、背景、フォーカスを比較し、自動検査と目視判断を分ける。

## 過去の採用記録

以下は各機能の採用時点の記録。現行の対戦HOME、ナビゲーション、書体は上記の仕様を優先する。

### マルチのランキング（2026-12-22 採用 A）

最初は本人と前後各2人だけを表示する。本人は青い帯と「自分」の文字で示し、晶刃の紋章・MMR・戦績と購入率上位5枚を同じ行に置く。未参加時はランク対戦の案内を表示する。「全体ランキング」で初めて先頭から100人ずつ読み込み、「前後の順位」で現在地へ戻る。名前はプロフィールへのリンク。実装は [leaderboard.ts](../client/src/screens/leaderboard.ts)、検証は [ブラウザー試験](../tests/leaderboard-nearby-browser.mjs)。

### シーズンパス「月光の回廊」（2026-12-22 採用 A）

マルチHOMEの「パス」はシーズン報酬から開く。星降る書庫の原画と現在レベルを残してデイリー・ウィークリーに切り替える。受け取れる報酬または追加XPがあるタブとHOMEのパスだけに通知点を表示。HOMEのデイリー通知は従来のシャード報酬専用。ショップのプレミアムパスは引き続き特典の案内のみ。

- 通常のログイン、対戦終了、HOMEのデイリー報酬受取による自動XPを維持する。以下は更新前に個別またはタブ内で一括受取する追加XP。Lv.10で上限となり、未受取XPの通知を終了する。
- デイリーは日本時間の毎日0時に更新。ログインで20、対戦2回で40、HOMEのデイリー報酬2回受取で30 XP。
- ウィークリーは日本時間の毎週月曜0時に更新。ログイン3日で60、対戦7回で80、HOMEのデイリー報酬5回受取で50 XP。
- [画面](../client/src/ui/seasonProgress.ts)と[スタイル](../client/src/styles/seasonProgress.css)、[サーバー判定](../server/src/seasonPass.ts)。判定・更新境界は `node tests/season-quests.mjs`、多言語の画面確認は `tests/market-browser.mjs`。

### マルチのプロフィール（2026-12-25 採用、12月23日のA案）

プレイヤーレベルと経験値は廃止。HOMEの本人欄は肖像と名前を一行で表示する。シーズンパスの進捗、対戦ランクとMMR、BOTの初回クリア報酬は独立して扱う。

本人の「戦績」は「全体」で開く。ランクマッチとノーマル（フレンド対戦を含む）の完了分を終了順に並べる。BOT戦は含めない。通算の勝敗・勝率と直近20戦の成績を並べ、下端で20戦ずつ追加し、読み込んだ全試合の勝率を再計算する。勝率の分母は引き分けを含む。勝敗の帯は最新20戦へのショートカットとして残す。

- 左列に晶刃の紋章・ランク・MMRを置く。シーズン順位は小さく、背景のシーカーは淡くする。今季の直近20戦までの連続した確定MMR推移と過去シーズンは閉じておく。
- ランクマッチの購入カードとスターターの上位5枚を、記録のある試合に対する購入率・採用率と、そのカードを使った試合での勝率とともに示す。カードごとに1試合1回、固定枠を除く。幅760px以下ではカード別成績を折りたたむ。
- 各試合を開くと購入カードとターン数、保存済みのランク戦では初期デッキと確定したMMR増減を表示する。
- ランキングとフレンドから開く公開プロフィールの範囲は維持する。本人だけが見られる試合詳細を公開レスポンスに含めない。

#### A案の操作改善（2026-12-26 本番反映）

- 勝敗の帯と対戦履歴はどちらも左上が最新。帯からその試合の詳細を開く。履歴を追加した後は「直近20戦に戻す」で集計範囲を戻せる。上矢印は読み込み件数を保持して先頭に戻る。
- 対戦相手の名前と勝敗は、本人の未読込分を含む履歴を検索する。ランクマッチのカード別成績は画像で拡大、名前で購入／初期デッキの別を保って履歴を絞り込む。カード別成績は記録のある全試合、履歴上部の勝率は表示中の試合が対象。
- 「直接対決」の名前は公開プロフィールをその場で開く。隣の「履歴」は同名の相手を混ぜず、該当する相手との試合を表示する。勝率は戦績と同じく引き分けを分母に含める。
- プロフィール内のタブ移動では読み込み済みの試合・開いた詳細・位置を保持する。獲得勲章と勲章進捗の検索条件も別々に保持し、進捗は達成率順を初期状態にする。

#### 他のプレイヤーのプロフィール（ローカル検証版）

- ランキング、フレンド一覧、HOMEのフレンド欄、直接対決では同じダイアログを使う。前後のボタンは開いた一覧の表示順と範囲に従う。カード詳細を閉じたら元のカード、プロフィールを閉じたら呼び出し元に戻す。
- 通算と直近最大20戦はランクマッチだけを集計。直近3戦の初期デッキは1試合ずつ表示し、直前のデッキがあるときだけ枚数差を示す。購入率は購入記録のある試合が分母。狭い画面ではデッキと購入率を切り替える。
- 非公開時は戦績・比較を隠す。「自分と比較」を選んだときだけ本人のプロフィールを取得する。直接対決は本人の相手別成績にある場合のみ、ノーマルを含む本人視点で示す。公開APIの項目は増やさない。
- 実装は [rankedProfile.ts](../client/src/ui/rankedProfile.ts) と [profile.ts](../client/src/screens/profile.ts)。[公開プロフィールのブラウザー試験](../tests/public-profile-browser.mjs) で画面遷移と通信の前後を確認する。
- [画面](../client/src/ui/profileRecord.ts)・[試合記録](../server/src/social.ts)・[集計テスト](../tests/ranked-profile.mjs)・[ブラウザー試験](../tests/profile-record-browser.mjs)


### モード選択 C4「星降る特集」（2026-12-23 採用）

標準の意匠（設定値 4）は上段の回帰遊戯・対戦と下段の告知・イベントで構成する。実際のフレンド欄を除いた領域で縦横を判定する。両ロゴと原画を維持し、役割と補足を紺の帯に表示。双月は遷移時に表示する。告知の高さは通常 20.25%、高さ 530px 以下の横画面で 19.5%、縦画面で 15%（いずれも従来の 75%）。残りを両モードに使う。告知は6秒ごとに横へスライドし、スワイプ・位置ボタン・左右キーで選択できる。一時停止と再開に対応し、動きの軽減時は手動のみ。「星降る書庫」は詳細からシーズンパスへ、「図鑑と保存庫」は回帰遊戯の拠点へ進む。閉じると告知にフォーカスが戻る。ほかの意匠（設定値 2・3）は維持する。

実装は [選択画面](../client/expedition/client/index.html)・[レイアウト](../client/expedition/client/dualScene.css)・[操作](../client/expedition/client/shell.mjs)・[遷移](../client/src/ui/modeClient.ts)。[告知の切り替え](../client/expedition/client/features.mjs) は各スライドの data-dialog で詳細を対応付ける。ブラウザー検証は tests/mode-features-browser.mjs、tests/home-tier-browser.mjs、tests/market-browser.mjs、tests/silver-ink-entry-browser.mjs。

### カードタブの選択帯（2026-12-27 採用）

対戦メニューでは[カードタブ](../client/src/ui/nocturne/hub.ts)に「カードリスト」「デッキ編集」の順で表示する。[プレビュー](../client/src/ui/nocturne/showcase.ts)の切り替えに合わせて、[選択中の行](../client/src/ui/nocturne/hub.css)だけにHOMEと同じ選択帯（地色の不透明度16%）を表示する。マウス、矢印キー、タッチ用のプレビュー切替に対応し、行のクリックやタップで各画面を開く。

カードタブの選択UIは、白刃適用前のHOMEのモード選択の表示寸法を基準に125%とする。1440×900では日本語見出しが約23.6px、1行の高さが約90px、幅が486px。縦画面では幅を画面の76%に収め、短い横画面では各行の高さを44px以上確保する。右側のカードプレビューと共通ナビは拡大しない。

### 旧カードメニュー「星のしおり」（2026-12-23 採用）

「カードリスト」と「デッキ編集」は斜めの輪郭と銀の細線を共有する。カードメニューでは両方の輪郭に沿って紺色の影を落とし、縦並びや高さの低い画面では影を小さくする。上中央は浅い切り込みだけを残し、リボンは付けない。下中央に青い菱形と白い四芒星を置く。左は ELF_HAVEN、右は選択デッキの代表カード。装飾はボタンの一部で、個別の操作対象にしない。

[画面](../client/src/screens/cardHub.ts)・[枠と配置](../client/src/styles/cardHub.css)・[白青テーマ](../client/src/styles/porcelain.css)が対象。ブラウザー検証は LORE_TEST_ORIGIN にプレビューの URL を指定して `node tests/card-hub-browser.mjs`。PC・横長・縦長での表示、代表カード、一覧とデッキへの遷移を確認する。

マルチHOMEのランクマッチ・ノーマルマッチ・告知バナーは、[共通の枠と矢印](../client/src/ui/starFrame.ts)を使う。[HOME](../client/src/screens/home.ts)で対戦欄と告知欄それぞれの縦横比に合わせて輪郭を指定する。対戦欄と告知欄は原画の上に枠を重ねる。表示と操作範囲は同じ輪郭で切り抜く。画面サイズごとの検証は [HOME のブラウザー試験](../tests/home-tier-browser.mjs) に含める。

### マルチ対戦準備（2026-12-23 採用）

[対戦準備](../client/src/screens/matchPreparation.ts)は両モードでA案の構成を使い、デッキ欄はC案の選択リストと3×3のカード表示を使う。初期表示は保存中のデッキ。ランクはティアと昇格進捗、ノーマルはフレンドとIDによる対戦申し込みを表示する。「マッチング開始」で公開キューに入る。待機人数と予想時間は表示しない。非公開対戦は相手の承諾後に始まる。
