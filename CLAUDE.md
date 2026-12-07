# 数独 (first_sudoku)

数独 Web アプリケーション。本番: https://sudoku.mx244.com/

当初は Vanilla JavaScript で作成し、2026-11 に React + TypeScript + Vite へ移行した（フェーズ1〜3完了）。現在の本体は React 版で、旧版は 2026-12-07 に削除した（下記の「旧版 (`src/`) の位置付け」参照）。以前の本ファイルにあった「vanilla JS製・package.json なし、ビルドなし・`src/` を直接コピーして配信」という記述は移行前のもので、現状とは異なる（2026-12-07 に現状へ書き直し）。

## 進め方

- 返答・ドキュメント・コメントは日本語で書く
- 方針（2026-11-28 ユーザー指示）: AI 駆動開発でリッチに改修していく
- 大規模な作り直しは計画を立ててユーザーに示し、承認を得てから着手する（React 化はこの手順で実施済み: `docs/react-migration-plan.md`、PR #11 計画 → #13〜#15 で移行）
- `master` ブランチへのマージ（=本番デプロイ）と AWS 設定変更は都度承認が必要
- 実データ・秘密情報はリポジトリに書かない

## 構成

- React 18.3 + TypeScript 5.9 + Vite 6（バージョンはルートの `package.json` が正）
- 本体は `app/` 配下。Vite の root は `app/`（`vite.config.ts`）
  - `app/top/` : TopPage（難易度選択、デイリーチャレンジ入口、再開・統計表示）。エントリは `app/index.html`
  - `app/game/` : GamePage と状態管理フック `useSudokuGame.ts`（入力・メモ・ヒント・Undo・消しゴム・キーボード操作）。エントリは `app/sudoku.html`
  - `app/lib/` : 純粋ロジックと永続化
    - `generator.ts` : 完成盤面生成・解の一意性を保つ除去・解数カウント。難易度ごとの除去数は 30/40/50/55
    - `daily.ts` : デイリーチャレンジ。日付（ローカル日付 `YYYY-MM-DD`）をシードにした決定論的生成（FNV-1a + mulberry32）で、同じ日は全ユーザー共通の1問。難易度はノーマル相当（除去数40）に固定。クリア記録・ストリーク・ベストタイムを保持する
    - `storage.ts` : 途中保存・クリア統計・テーマの localStorage 読み書き
    - `sound.ts` : 効果音。外部音声ファイルは使わず Web Audio API のシンセサイズ音のみ（配置・エラー・クリア）。ON/OFF 切替可で、設定は localStorage に保存
    - `confetti.ts` / `format.ts` : クリア時の演出、表示整形
  - `app/public/` : CSS と画像（ビルド時に `dist/` へコピーされる）
- 状態管理は React 標準のみ。外部の状態管理ライブラリは導入していない
- データはサーバーを持たず、すべて端末の localStorage に保存する。主なキー（形式は移行前と互換を維持）:
  - `sudoku-progress`（通常モードの途中保存）、`sudoku-daily-progress`（デイリー用。日が変われば破棄）
  - `sudoku-stats`（クリア統計）、`sudoku-theme`（テーマ）、`sudoku-daily-record`（デイリーのクリア記録・ストリーク・ベストタイム）、`sudoku-sound-enabled`（サウンド ON/OFF）

## 旧版 (`src/`) の位置付け

- `src/` は移行前の Vanilla JavaScript 版。移行後はロールバック用に1世代分だけ残置していたが、2026-12-07 にユーザーの決定で削除した
- 旧版が必要になった場合は Git の履歴から復元できる（削除直前の状態は削除コミットの親コミットに残っている）
- 旧版専用の統合テスト `tests/sudoku.test.js`（`npm test`）も旧版と一緒に削除した。現在のテストは Vitest（`npm run test:unit`）のみ
- 新機能や修正は `app/` 側に入れる

## コマンド

ルートの `package.json` の scripts が正。`dev` script は定義されていない。

```bash
npm ci             # 依存のインストール（Node 22 を CI で使用）
npm run build      # 型チェック (tsc) + Vite ビルド。成果物は dist/
npm run test:unit  # Vitest（app/ 配下の *.test.ts / *.test.tsx、jsdom）
npm run typecheck  # tsc --noEmit
```

ローカルで画面を確認するときは `npx vite`（root は `app/` に設定済み）を使う。

## テスト

- 単体・コンポーネントテスト: Vitest + Testing Library（`app/**/*.test.{ts,tsx}`）。問題生成、デイリー（シード・ストリーク等）、サウンド、保存、TopPage / GamePage を対象とする
- 旧版の統合テスト（`tests/sudoku.test.js`）は旧版の削除と一緒に 2026-12-07 に削除した
- PR 向けの CI ワークフローは無い。テストが自動で回るのは `master` への push 時（デプロイワークフローの Test ステップ）のみなので、マージ前に手元で `npm run test:unit` と `npm run build` を通すこと

## デプロイ

- `master` ブランチへの push → GitHub Actions (`.github/workflows/main.yml`) が本番デプロイになる
- 手順（ワークフローの実装どおり）: `npm ci` → テスト（`test:unit`）→ `npm run build` → `aws s3 cp --recursive` で `dist/` を S3 バケット `sudoku-mx244.com`（us-east-1）へ配信 → CloudFront 無効化
- CloudFront 無効化は必須の手順としてワークフローに組み込み済み（2026-11-28 追加）。S3 へ反映しただけではキャッシュに旧版が残るため、無効化ステップを外さないこと。ディストリビューション ID はワークフロー内に記載されているものを使う（本ファイルには転記しない）
- 旧版時代の「`src/` を直接コピーする」デプロイはフェーズ3（PR #15）で `dist/` 配信へ切り替え済み
- 注意: GitHub 上のデフォルトブランチは `main` だが、デプロイ対象は `master` で、両者は一致していない（2026-12-07 確認時点で `master` が先行している）。作業ブランチを切るときと PR の向き先を取り違えないこと。デフォルトブランチをどうするかは未整理のままである

## 現在の状況（2026-12-07）

- React 化フェーズ1（土台、PR #13）、フェーズ2（画面移植、PR #14）、フェーズ3（本番切替、PR #15）まで完了し、本番は React 版が配信されている
- デイリーチャレンジとサウンドを追加済み（PR #16）: 1日1問（日付シードの決定論的問題）、クリア記録・ストリーク・ベストタイム、合成音のみの効果音（切替可）
- 旧 Vanilla JS 版（`src/`）と旧版専用の統合テストは 2026-12-07 に削除した（Git の履歴から復元可能）
- それ以前に揃った機能: 解の一意性チェック付き問題生成と難易度4段階、メモ、ヒント、Undo、消しゴム、キーボード操作、途中保存、クリア統計、ダークモード、タイマー、ポーズで盤面を隠す、クリア時の紙吹雪と完了ダイアログ

## 既知の注意

- 本番が日本国外から 403 を返すことがあるという情報がある。地理制限によるものとされているが、本ファイルの書き直し時点では現物（CloudFront の設定）での裏取りはしていない。サイト障害と決めつけず、まず国内からの表示と配信状態を確認すること
- 2026-11-28 のテキスト取得では本番が 403 を返した記録が旧版の本ファイルにあった。これも上記と同じ事情の可能性があるため、取得方法だけで公開状態を判断しないこと
