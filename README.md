# PhysicsLab

ブラウザー上で動作する物理シミュレーターです。Position Based Dynamics（PBD）を用いて、物体の動きや衝突を計算します。

- [使い方・仕様のドキュメント](https://lab.takadev.jp/docs)
- [不具合報告・改善提案](https://github.com/Taka005/PhysicsLab/issues)

![スクリーンショット](./screenshot.png)

## ローカルで実行する

Bunをインストール後、リポジトリのルートで次のコマンドを実行します。

```bash
bun install --frozen-lockfile
bun dev
```

開発サーバーが表示するURLをブラウザーで開いてください。

Webアプリは`apps/web/`、APIは`apps/api/`に配置しています。ルートの`bun dev`と`bun run build`はそれぞれWeb workspaceの開発・ビルドコマンドを実行します。

## APIサーバー

Cloudflare Workers上で動作するHono APIは`apps/api/`にあります。開発サーバーは次のコマンドで起動できます。

```bash
bun run api:dev
```

ローカルの`http://localhost:8787/health`でヘルスチェックにアクセスできます。Cloudflareへのデプロイは`bun run api:deploy`で行います。

WebアプリのHono RPCクライアントは`apps/web/src/lib/api.ts`にあり、APIの型を共有します。APIのURLは`NEXT_PUBLIC_API_URL`で設定できます（省略時は`http://localhost:8787`）。GitHub Pagesで利用する場合は、GitHub ActionsのRepository variableにWorkerのURLを登録してください。

## ビルド

```bash
bun run build
```

静的サイトが`apps/web/out/`に出力されます。開発手順や構成の詳細は[開発ドキュメント](https://lab.takadev.jp/docs/development)を参照してください。
