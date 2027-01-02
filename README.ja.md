# family-albums

[English](README.md) | 日本語

家族だけで見る写真・動画アルバムのサイトです。画面は日本語と英語を切り替えられます。手元の写真から静的ページを作り、Cloudflare Pages(Pages Functions と D1)で公開して、Cloudflare Access でログインを必須にします。

このリポジトリにあるのはプログラムだけで、写真やアルバムのデータは含みません。

- [使い方(見る人向け)](#使い方見る人向け)
- [写真をアップする方法](#写真をアップする方法)
- [アルバムを作る(管理する人向け)](#アルバムを作る管理する人向け)
- [最初の設定](#最初の設定)
- [セキュリティ](#セキュリティ)

## 使い方(見る人向け)

### ログインとホーム画面への追加

1. 教えてもらったアドレスを開き、登録してあるメールアドレスを入力します。
2. メールで届く確認コードを入力します。
3. iPhone では Safari の共有ボタンから「ホーム画面に追加」を選ぶと、アプリのように開けます。

ログアウトは、アルバム一覧のいちばん下の「ログアウト」です。

画面の右上の「English」で英語表示に、「日本語」で戻せます。選んだ言語は端末ごとに記憶されます。

アルバム名や名所の名前の英訳は `albums/i18n_en.json`(`{"日本語": "English"}`)に書きます。訳がないものは、ビルド時に一覧が出ます。

### アルバムを見る

| タブ | 表示されるもの |
|---|---|
| ぜんぶ | アルバムに入れた写真と動画 |
| 全写真 | アルバムに入れていない似た写真も含めた全部 |
| ベスト | ベストに選んだ写真 |
| 動画 | 動画だけ |
| 未収録 | アルバムに入れていない写真(ゴミ箱もここから開きます) |

写真を押すと大きく表示されます。

- 左右にスワイプ(パソコンは矢印キー)で前後の写真
- ダブルタップかピンチで拡大、下にスワイプで閉じる
- ▶ でスライドショー、⤓ で保存
- 名所で撮った写真には、上部に 📍 と名前が出ます

### いいね・コメント

- 🤍 を押すといいね、もう一度押すと取り消しです。押した人の名前が表示されます。
- 💬 でコメントを読んだり書いたりできます。削除できるのは、書いた本人と管理者です。

### みんなで写真を選ぶ

ここでの操作は、家族全員の画面に反映されます。

- **追加・入れ替え:** 同じ場面の写真が下に並びます。いい写真があれば「追加」か「入れ替え」を押します。
- **ベスト:** ☆ を押すとベストに入ります。
- **ゴミ箱:** 🗑 を押すと隠れます。削除はされず、「未収録」タブのゴミ箱からいつでも戻せます。
- **まとめて比較:** アルバム下の「📷 みんなで写真を選ぶ」で、似た写真を並べて選べます。

## 写真をアップする方法

サイトの画面から直接アップロードする機能はありません。写真を管理者の Mac に集めて、そこから公開します。流れは **iPhone → Mac の `inbox/` → 取り込み → アルバムに追加 → 公開** です。

### iPhone から Mac に送る

| 方法 | 向いている場面 | 手順 |
|---|---|---|
| USB ケーブル(おすすめ) | 数百枚以上、数GB | Mac の「イメージキャプチャ」を開き、iPhone を選びます。読み込み先を `~/MyApps/family-albums/iphone-library/inbox` にして「読み込む」か「すべて読み込む」を押します。「読み込み後に削除」はオフのままにします。 |
| AirDrop | 数十枚まで | iPhone の写真アプリで選んで、共有から AirDrop で Mac に送ります。「オプション」で位置情報を含めてください。届いたファイル(ダウンロードフォルダ)を `inbox/` に移します。 |

対応している形式は、写真が HEIC、JPEG、PNG、DNG、GIF、WebP、動画が MOV、MP4、M4V です。

### 家族が撮った写真を追加する

撮った人に、メッセージアプリなどで管理者に送ってもらいます。送り方によっては撮影日時と位置情報が消えます。その場合はファイルの日時が使われるので、取り込んだあとに `manifest.tsv` の `taken` 列を直してください。

### 取り込んで公開する

1. [写真を取り込む](#2-写真を取り込む)
2. 新しい旅行なら[アルバムを定義](#3-アルバムを定義する)します。既存のアルバムに足す場合は、`album.json` の章の `photos` にファイル名を追加します。
3. [公開する](#5-公開する)

## アルバムを作る(管理する人向け)

macOS で、`~/MyApps/family-albums` の下に次の配置で使います。Python 3、ffmpeg、Xcode Command Line Tools、Node.js が必要です。

```
~/MyApps/family-albums/
  iphone-library/
    inbox/        取り込む写真と動画
    originals/    取り込み済みの原本
    tools/        このリポジトリのプログラム
    manifest.tsv  撮影日時と位置の一覧(自動作成)
  albums/
    <id>/         アルバムごとの設定(<id> は英小文字と数字)
    i18n_en.json  タイトルと名所の英訳
    web/          公開用のプログラム
```

### 1. 準備(最初の1回)

```sh
cd ~/MyApps/family-albums/iphone-library
mkdir -p inbox originals
for t in scan score resize tiny; do swiftc -O tools/$t.swift -o tools/$t; done
echo '{}' > dups.json
```

### 2. 写真を取り込む

`inbox/` にファイルを入れて実行します。撮影日時がファイル名の先頭に付いて `originals/` に移ります。

```sh
tools/scan
python3 tools/organize.py
```

### 3. アルバムを定義する

`~/MyApps/family-albums/albums/<id>/trips.json` を作ります。

```json
{
  "title": "旅行の名前",
  "subtitle": "行き先など",
  "order": 1,
  "trips": [
    { "title": "1日目の場所", "from": "2026-01-01", "to": "2026-01-02", "videos": [] }
  ]
}
```

- `from` と `to` の期間の写真が、章ごとに入ります。
- `videos` には、入れたい動画の `originals/` でのファイル名を並べます。
- 入れたくない写真は、同じフォルダの `exclude.json` にファイル名の配列で書きます。

```sh
python3 tools/mkalbum.py make <id>   # 似た写真を場面にまとめ、各場面から1枚を選びます
python3 tools/dups.py                # 重複を探して dups.json に書きます(反映は make の再実行)
```

**注意:** `make` を再実行すると `album.json` と `groups.json` は作り直され、手で編集した内容は消えます。先にコピーを取ってください。画面から行った選定、いいね、コメントはデータベースにあるので残ります。

### 4. 名所の名前を付ける(任意)

`albums/<id>/places.json` に「表示用の画像名: 名前」を書きます。画像名は、原本のファイル名の拡張子を `.jpg` にしたものです。

```json
{ "2026-01-01_120000_IMG_0001.jpg": "東京タワー" }
```

### 5. 公開する

```sh
cd ~/MyApps/family-albums
python3 iphone-library/tools/build.py
rsync -a --delete albums/site/ albums/publish/
(cd albums/web && npx wrangler pages deploy --branch main)
```

### 家族を追加する

1. Cloudflare Access のポリシーに、メールアドレスを追加します。
2. 表示名を付ける場合は、シークレット `NAMES` を更新して、もう一度公開します。

### 管理者だけのアルバム

`trips.json` に `"private": true` を書き、`albums/web/functions/_middleware.js` の `PRIVATE` にアルバムの `<id>` を加えます。この2つが合わないと、ビルドが失敗します。

## 最初の設定

1. `albums/web/wrangler.toml.example` を `wrangler.toml` にコピーします。
2. D1 データベースを作り、`database_id` を書いて、`schema.sql` を読み込みます。

   ```sh
   cd ~/MyApps/family-albums/albums/web
   npm install
   npx wrangler d1 create family-albums
   npx wrangler d1 execute family-albums --remote --file=schema.sql
   ```

3. Pages プロジェクトを作り、Cloudflare Access のアプリケーションを **`<project>.pages.dev` と `*.<project>.pages.dev`(確認用URL)の両方** にかけます。独自ドメインを使う場合は、それも加えます。
4. シークレットを `npx wrangler pages secret put <名前>` で登録します。

   | 名前 | 内容 |
   |---|---|
   | `ACCESS_TEAM` | Cloudflare Access のチーム名 |
   | `ACCESS_AUD` | Access アプリケーションの Audience タグ |
   | `OWNER` | 管理者のメールアドレス |
   | `NAMES` | 表示名の JSON。キーはメールアドレスの @ より前(例: `{"alice":"母"}`) |

5. Pages の設定で、Functions の上限を超えたときの動作が **Fail closed** になっていることを確認します。

### 手元で試す

`albums/web/.dev.vars` に `OWNER=...` と `NAMES=...` を書いて(Git の対象外です)、`npx wrangler pages dev ../publish` を実行します。

## セキュリティ

- アクセス制御はすべて Pages Functions で行います。**Fail open にすると、1日の上限を超えたときに写真が誰でも見られる状態になります。**
- `ACCESS_*` を設定していない手元の環境では、localhost はログイン済みとして扱います。`wrangler pages dev` を `--ip 0.0.0.0` などでネットワークに公開しないでください。
- ログインできる家族は全員、写真の選定、ゴミ箱、いいね、コメントを操作できます。
- 写真、`manifest.tsv`、`album.json`、`places.json`、`i18n_en.json`、`wrangler.toml`、`.dev.vars` はコミットしないでください(`.gitignore` は、許可したファイルだけを対象にします)。
