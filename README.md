# markdown共有ボタンジェネレーター
## 概要
マークダウンに共有ボタンを設置するための文字列を生成します。

## 使い方
1. https://markdown-share-button.hoshimikan6490.com/ にアクセスする。
2. 共有させたいURLを入力する。
3. 共有させたいSNSを選択し、項目によっては適切に詳細を記述する。
4. 「生成」ボタンを押すと、下に文字列が生成されるので、それをマークダウンにコピペする。

## その他について
これら以外の項目に関しては以下の記事をご覧ください。
[![image](https://github.com/user-attachments/assets/acbdf072-8ae6-4791-9188-2288a183657e)](https://note.com/hoshimikan6490/n/n80816e1e839d?sub_rt=share_pw)

## API・開発者向け
- API ドキュメント: https://markdown-share-button.hoshimikan6490.com/docs/api
- OpenAPI 定義: https://markdown-share-button.hoshimikan6490.com/openapi.json

### ファイル構成
- `public/js/share-core.mjs` … SNSの定義と共有ボタン生成ロジック（画面・API・AIエージェント向けツール共通の元データ）
- `public/agent-tools.js` … ブラウザ上のAIエージェント向けツール（WebMCP）
- `scripts/build.mjs` … `/api/v1/*.json`・`openapi.json`・`/docs/api`・`/healthz`・`/.well-known/*`・`sitemap.xml` を生成（生成物は git 管理外）

`npm run dev` / `npm run deploy` の前に、wrangler が自動で `npm run build` を実行します。
