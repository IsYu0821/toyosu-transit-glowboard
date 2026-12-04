# 豊洲駅 発車案内

豊洲駅を発車する東京メトロ有楽町線と都営バスの時刻・行先を、電光掲示板風のボードで表示する Web サイトです。ODPT (公共交通オープンデータセンター) のデータをサーバー側で取得し、ブラウザには整形済みのデータだけを返します。ODPT のアクセストークンがクライアントへ渡ることはありません。

## 主な機能

- 有楽町線の時刻表・種別・行先・番線・終電表示
- 豊洲駅前の都営バス時刻表 (のりば・系統・行先)
- 東京メトロ GTFS-RT の運行情報
- 都営バス GTFS-RT による豊洲駅前付近の車両数とのりば別内訳
- 平日 / 土休日ダイヤの自動判定 (振替休日を含む)
- 30 秒間隔の自動更新と手動更新
- 公開 JSON API (`/api/departures`)

## 技術構成

| 領域           | 採用技術                         |
| -------------- | -------------------------------- |
| フレームワーク | TanStack Start / TanStack Router |
| UI             | React 19, Tailwind CSS 4, Glisse |
| データ取得     | TanStack Query + サーバー関数    |
| ビルド         | Vite 8                           |
| サーバー       | Nitro (Node.js / Vercel preset)  |
| テスト         | Vitest + Testing Library         |

## アーキテクチャ

```
src/
├── routes/
│   ├── index.tsx                 発車案内ページ
│   ├── api/departures.ts         公開 JSON API
│   └── api/health.ts             ヘルスチェック
├── lib/
│   ├── departures.server.ts      ODPT / GTFS-RT の取得と集約 (server only)
│   ├── departures.functions.ts   ページ用サーバー関数
│   ├── bus-realtime.ts           都営バス GTFS-RT の車両集計
│   ├── http.ts                   タイムアウト・再試行付き HTTP クライアント
│   ├── cache.ts                  TTL + stale キャッシュ
│   └── service-clock.ts          運行日・ダイヤ判定
└── server.ts                     SSR エラー処理
```

- ページの初期表示は SSR 時にサーバー関数からデータを取得します。
- クライアント更新時もサーバー関数を呼ぶため、API キーはサーバープロセス内に留まります。
- ODPT へのアクセスはメモリキャッシュで集約し、上流障害時は期限切れのキャッシュを返します。

## 開発

### 必要なもの

- Node.js 24 LTS
- npm 11 以上

### セットアップ

```sh
cp .env.example .env
# .env に ODPT_CONSUMER_KEY を設定

npm install
npm run dev
```

開発サーバーは `http://localhost:3000` で起動します。`.env` は開発時とビルド時に自動で読み込まれます。

### 環境変数

| 変数                | 必須                         | 説明                    |
| ------------------- | ---------------------------- | ----------------------- |
| `ODPT_CONSUMER_KEY` | 東京メトロのデータを使う場合 | ODPT のアクセストークン |

キーを未設定でも都営バスの公開データだけで動作します。`VITE_` 接頭辞を付けないでください。付けるとクライアントへ公開されます。

### スクリプト

| コマンド            | 内容                                      |
| ------------------- | ----------------------------------------- |
| `npm run dev`       | 開発サーバー                              |
| `npm run build`     | 本番ビルド (`.output/` に出力)            |
| `npm start`         | 本番サーバー (`PORT` 環境変数、既定 3000) |
| `npm run typecheck` | TypeScript 型チェック                     |
| `npm run lint`      | ESLint + Oxlint                           |
| `npm test`          | ユニットテスト                            |
| `npm run check`     | 型チェック・lint・テストを一括実行        |

## デプロイ

`npm run build` の成果物は Node.js で動く自己完結サーバーです。

```sh
npm run build
ODPT_CONSUMER_KEY=... PORT=3000 npm start
```

Docker を使う場合:

```sh
docker build -t toyosu-transit-glowboard .
docker run --rm -p 3000:3000 -e ODPT_CONSUMER_KEY=... toyosu-transit-glowboard
```

Nitro の preset は `vite.config.ts` で変更できます。Cloudflare Workers など Node.js 以外へ移す場合は `nitro({ preset: "..." })` を指定してください。

### Vercel Hobby

個人・非商用の場合は、クレジットカード不要の Vercel Hobby を利用できます。`vercel.json` と `vite.config.ts` の Vercel preset により、Vercel 上では `.vercel/output` を生成します。Node.js / Docker ビルドは従来どおり `.output` です。

1. Vercel で GitHub リポジトリを Import する。
2. Project Settings の Environment Variables に `ODPT_CONSUMER_KEY` を追加する (Production / Preview / Development)。`VITE_` 接頭辞は付けない。
3. デプロイする。公開 URL は `https://<project-name>.vercel.app`。

補足:

- Vercel Hobby は個人・非商用限定。商用化する場合は Pro 以上が必要。
- 無料枠は転送 100 GB/月、CDN/関数 100 万リクエスト/月、関数呼び出し 100 万回/月、CPU 4 時間/月。
- 関数は東京 (`hnd1`) を指定している。Hobby で利用できない場合は `vite.config.ts` の `regions` を変更する。
- 関数の最大実行時間は 60 秒。`/api/departures` は上流取得を含むため、Vercel 上でも 15 秒キャッシュが有効。
- ローカルで Vercel preset を確認する場合:

```sh
VERCEL=1 npm run build
find .vercel/output -maxdepth 3 -type f | sort
```

Vercel CLI を使う場合:

```sh
npx vercel link
npx vercel env add ODPT_CONSUMER_KEY production
npx vercel --prod
```

## API

| エンドポイント        | 内容                                   |
| --------------------- | -------------------------------------- |
| `GET /api/departures` | 発車案内データ (JSON, 15 秒キャッシュ) |
| `GET /api/health`     | 死活監視用                             |

`/api/departures` は CORS を許可しているため、外部のサイネージやダッシュボードからも利用できます。上流への負荷を抑えるため、短周期のポーリングは避けてください。

レスポンスの `busesAtStop` は豊洲駅前付近にいる都営バス車両数、`busPoles` はのりば別の内訳、`busRealtimeAt` は GTFS-RT の更新時刻です。

## データについて

- データ出典: 公共交通オープンデータセンター (ODPT)
- 東京メトロの時刻表・GTFS-RT は ODPT アクセストークンが必要です。
- 都営バスの GTFS-RT は公開 API を利用しています。このフィードは車両位置のみで、到着予測や遅延情報 (TripUpdate) は含まれません。
- 表示は時刻表を基準にしており、遅延時も時刻表の時刻を表示します。
