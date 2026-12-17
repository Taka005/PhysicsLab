---
title: 開発
description: PhysicsLabのローカル開発、ビルド、ドキュメントの編集
---

# 開発

## 必要なもの

- Bun
- Git

## セットアップと実行

リポジトリを取得し、依存関係をインストールして開発サーバーを起動します。

```bash
git clone https://github.com/Taka005/PhysicsLab.git
cd PhysicsLab
bun install --frozen-lockfile
bun dev
```

ターミナルに表示されたローカルURLをブラウザーで開きます。開発サーバーの終了は`Ctrl+C`です。
Webアプリのディレクトリ（`apps/web/`）で`bun install`を実行した場合も、依存関係はそのworkspace内にインストールされます。

## ビルド

```bash
bun run build
```

Next.jsの静的サイト出力は`apps/web/out/`に生成されます。GitHub Actionsは`main`へのpushまたは手動実行でこのビルドを行い、GitHub Pagesへデプロイします。Pages用のベースパスはビルド時に`NEXT_BASE_PATH`環境変数で設定されます。

Webアプリの型チェックは`bun run web:typecheck`で実行できます。現在、専用のテスト・lintコマンドは定義されていません。変更後は少なくとも`bun run build`で静的ビルドを確認してください。

## APIサーバー

Cloudflare Workers上で動作するHono APIは`apps/api/`にあります。リポジトリのルートで開発サーバーを起動します。

```bash
bun run api:dev
```

Wranglerのローカルサーバー（`http://localhost:8787`）でAPIを確認できます。`/health`は`{"status":"ok"}`を返します。APIの型チェックとCloudflareへのデプロイは次のコマンドで実行できます。

```bash
bun run --filter @physicslab/api typecheck
bun run api:deploy
```

デプロイ前にCloudflareアカウントへログインし、`apps/api/wrangler.jsonc`のWorker名を必要に応じて変更してください。

## Hono RPCクライアント

APIのルート型は`apps/api`からエクスポートされ、Webアプリの`apps/web/src/lib/api.ts`でHono RPCクライアントに適用されています。APIのURLは`NEXT_PUBLIC_API_URL`で指定でき、省略時は`http://localhost:8787`を使用します。デプロイ環境ではWorkerのURLを設定してください。GitHub PagesではRepository variable `NEXT_PUBLIC_API_URL`がビルド時に使われます。

```ts
const response = await apiClient.health.$get();
const health = await response.json();
```

ローカルでWebとAPIを同時に起動する場合は、別々のターミナルで`bun dev`と`bun run api:dev`を実行します。

## ドキュメントの編集

ユーザー向けドキュメントは`apps/web/src/content/`内のMarkdownファイルです。ページを追加する場合は同じディレクトリに`.md`ファイルを作成し、先頭に次の形式のフロントマターを記述します。

```md
---
title: ページ名
description: ページの概要
---
```

ドキュメントのサイドバーはページ一覧から自動生成されます。画面操作やスクリプトの仕様を変更した場合は、関連するドキュメントも更新してください。

## 主な構成

| パス | 内容 |
|---|---|
| `apps/web/src/app/` | Next.jsの画面、レイアウト、ドキュメントページ |
| `apps/web/src/components/` | キャンバス、コントロールパネル、各UI |
| `apps/web/src/context/`、`apps/web/src/hooks/` | UI状態とキャンバス操作 |
| `apps/web/src/lib/engine/` | 物理エンジン、物体、ワールドデータ |
| `apps/web/src/lib/script/` | スクリプトの字句解析、構文解析、変換 |
| `apps/web/src/lib/render/` | PixiJS描画、画像・GIF出力 |
| `apps/web/src/content/` | Markdownドキュメント |
| `apps/web/src/lib/api.ts` | Hono RPCクライアント |
| `apps/api/` | Hono APIとCloudflare Workersの設定 |

## 利用技術

Next.js、React、TypeScriptを基盤に、Nextraでドキュメントを表示し、PixiJSでキャンバスを描画します。物理計算にはPosition Based Dynamicsを用いています。
