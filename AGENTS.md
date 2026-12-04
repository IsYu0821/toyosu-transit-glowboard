# Repository Guide

## Overview

豊洲駅の発車案内を表示する TanStack Start アプリケーション。UI は Glisse と
Tailwind CSS、発車標部分は LED ボード風の独自スタイル (`src/styles.css` の
`led-board` / `text-led-*`) で構成する。

## Commands

- `npm run dev` — 開発サーバー (http://localhost:3000)
- `npm run build` — 本番ビルド (`.output/` に出力)
- `VERCEL=1 npm run build` — Vercel 用ビルド (`.vercel/output/` に出力)
- `npm start` — 本番サーバー
- `npm run typecheck` — TypeScript 型チェック
- `npm run lint` — ESLint + Oxlint
- `npm test` — Vitest
- `npm run check` — typecheck + lint + test

Node.js 24 LTS が必要。依存関係は npm で管理する (`package-lock.json`)。

## Architecture

- `src/routes/index.tsx` — 画面。データは `departuresQuery` 経由で取得する。
- `src/lib/departures.functions.ts` — ページ用のサーバー関数。
- `src/lib/departures.server.ts` — ODPT と GTFS-RT の取得・集約。`.server.ts`
  はクライアントバンドルに含めない。
- `src/routes/api/departures.ts` — 公開 JSON API。
- `src/lib/bus-realtime.ts` — 都営バス GTFS-RT (VehiclePosition) の車両集計。
- `src/lib/http.ts` — タイムアウト・再試行付きの HTTP クライアント。
- `src/lib/cache.ts` — TTL と stale fallback を備えたプロセス内キャッシュ。
- `vite.config.ts` — `VERCEL=1` のときだけ Nitro の `vercel` preset を使う。
  Node.js / Docker は `node-server` のまま。Vercel の関数リージョンは `hnd1`。
- `vercel.json` — Vercel Hobby 用のビルド設定。環境変数は Vercel の
  Project Settings で設定し、`VITE_` 接頭辞を付けない。

## Data and Secrets

- ODPT のアクセストークンは `ODPT_CONSUMER_KEY` からサーバー側でのみ読む。
- キーを `VITE_` 接頭辞付きの環境変数、クライアントコード、ログ、URL に
  出さない。`.env` はコミットしない。
- ODPT へのリクエストは `src/lib/cache.ts` のキャッシュ層を通す。直接
  `fetch` を画面コードから呼ばない。
- サーバー専用モジュールは `*.server.ts` に置き、クライアントコンポーネント
  から import しない。

## Linting

`npm run lint` は ESLint の後に Oxlint を実行する。Oxlint は
`tools/oxlint/strict.ts` の厳格なルールセットを `oxlint.config.ts` から読み込む。
型を読むルールがあるため、まず型エラーを直す。ルールを無効化したり ignore を
追加したりせず、コード側を直す。`FILE_OVERRIDES` はフレームワーク境界の
ファイルに限り、理由をコメントに残す。

- `as` キャスト、`any`、`console` は禁止。
- 名前付き import を使い、namespace import は使わない。
- エクスポートには戻り値の型を付ける。
- `if` には必ず波括弧を付け、条件は明示的に書く (`value !== null` など)。
- フォーマットは Prettier。`npx eslint .` で警告を確認し、
  `npx eslint --fix .` で適用する。

`tools/oxlint/` は lint 用の vendored プラグインであり、アプリのソースではない。
