# Wandbox WASM

melpon/wandbox の canine (5bce657) を Vite SPA として起動するローカル版です。

このフォルダで Node.js 22 を使い、`npm ci`、`npm run assets`、`npm run dev` の順に実行します。
ローカル配信用の dist は `npm run build` で作成し、`npm start` で起動します。
元の Remix / Cloudflare 用ルートはローカル版のビルドでは使いません。

- app/local.tsx でコンパイラ一覧を設定し、canine の Wandbox コンポーネントを起動します。
- app/utils/compile.tsx で実行リクエストを Worker に渡し、結果を Redux に返します。
- public/compile.js は public/vendor 同梱の @yowasp/clang と @bjorn3/browser_wasi_shim を使用します。
- 実行時引数は 1 行に 1 個。標準入力は実行前に入力します。追加タブは同一階層のヘッダーと .cpp / .cc / .cxx に対応します。
- コンパイル 90 秒、実行 5 秒、合計出力 64 KiB が上限です。履歴はブラウザ内に保存されます。
- WASI 向けのためネイティブ環境と異なります。ログインは無効です。

## コード補完

「コード補完を有効化」で clangd を読み込み、識別子の入力または Ctrl + Space で候補を表示します。
公式 Wandbox の /static/wasm/ から取得した clangd.js、clangd.worker.mjs、clangd.wasm を同梱しています。
初回は約 244 MiB をローカルから読み込みます。補完用のヘッダーは clangd 同梱版で、実行用の YoWASP とは異なります。
配信には localhost または HTTPS、COOP same-origin、COEP require-corp、CSS / JS / WASM に対応する MIME 設定が必要です。

共有されたコードのコメントが補完情報に含まれる場合があります。ホバー、補完候補、引数、関数の説明はすべてプレーンテキストで表示します。clangd が Markdown や HTML を返しても、その記号は文字として表示されます。

`npm run test:clangd` で、4 種類の説明と引数の強調表示をヘッドレス Chrome で検査します。Chrome の実行ファイルを指定する場合は環境変数 `CHROME_BIN` を設定してください。

## Clang オプション

Wandbox の /api/list.json にある clang-head の設定を app/clang-wasm.json に保存し、ローカル用に調整しています。既定は Warnings 有効、C++2b(GNU) です。Optimization は WASM 用に -march=native を省き、例外ランタイムのリンクエラーを避けるため -O2 -fno-exceptions を指定します。例外を使うコードには制約があります。Boost は同梱していません。追加のコンパイル引数は 1 行 1 個、実行時引数はコンパイル時オプションの「…」から表示できます。

## URL で共有

「実行」の右にある「共有」から URL をコピーします。実行前でも利用できます。
コードと追加ファイル、タイトル・説明、標準入力、コンパイル・実行設定を gzip 圧縮し、Base64URL で #wb1= に格納します。実行結果は含みません。
リンクを開いても自動実行されません。共有画面の編集は通常のクイックセーブに上書きしないため、変更を残すには新しいリンクを作成してください。
暗号化はされません。秘密情報を含めないでください。展開後の JSON 上限は 1 MiB、最大 128 ファイルです。長いリンクは送信先の制限で切れる場合があります。
別端末では同じアプリを起動するか、共有可能なホストのアプリ URL に # 以降を付けます。

## 単一 HTML 版（clangd なし）

Node.js 22 で npm ci と npm run assets の後に `npm run build:single` を実行すると、親ディレクトリの wandbox.html が生成されます。配布するのはこの 1 ファイルだけです。WebAssembly、Blob Worker、DecompressionStream に対応したブラウザで直接開きます。外部サーバーは不要です。共有 URL にはローカルパスが入るため、別端末へは # 以降だけを送り、受け手の HTML の URL に付けてください。

## 自動判定付き単一 HTML

`npm run build:full` で ../wandbox-full.html を生成します。Clang、clangd、各 Worker、標準ヘッダーを内蔵しています。clangd は「コード補完を有効化」を押したときに展開します。直接開く場合も同じ HTML を使えます。補完が使えない場合はエディタ下に理由が表示されます。

補完を使う場合は HTTPS または localhost で配信し、HTML のレスポンスに次のヘッダーを付けてください。

    Cross-Origin-Opener-Policy: same-origin
    Cross-Origin-Embedder-Policy: require-corp

ブラウザの共有メモリ対応も必要です。CSP でインラインスクリプト、Blob Worker や WebAssembly が禁止された環境では動作が制限されます。

## GitHub Pages 用の静的ビルド

Node.js 22 で canine ディレクトリから `npm ci`、`npm run assets`、`npm run build:pages` を実行します。同階層の SBOM ディレクトリに components.csv と THIRD-PARTY-NOTICES.txt が必要です。ビルド結果は親ディレクトリの dist-github-pages です。

1. dist-github-pages の中身を .nojekyll も含めて配信ルートに置きます。GitHub Pages のブランチ配信なら専用ブランチのルート、または公開設定に合わせた docs ディレクトリを使用します。ソースや node_modules は不要です。
2. HTTPS の末尾が / の URL を独立したタブで開きます。coi-serviceworker 0.1.7 が初回だけ再読み込みを行う場合があります。ファイルを直接開く方式には対応していません。
3. 「コード補完を有効化」で clangd を読み込みます。共有メモリが使えない環境では理由を表示します。実行と補完は別々の Worker で処理します。
4. 「ライセンス」から利用ソフトウェア一覧と原文を表示します。配布前に SBOM/README.md の未確認事項を確認してください。Pages の components.csv と pages.cdx.json には coi-serviceworker を含めています。

コンパイラと clangd は gzip 圧縮後に 8 MiB ごとに切り分けます。.bin をそのまま配信し、手動で Content-Encoding: gzip を付けないでください。ビルドに使った coi-serviceworker は pages/ に原文とともに保存しています。GitHub Pages のプロジェクト用サブパスにも対応しています。


## 配布時の権利表示

独自の追加・改造部分は [BSL-1.0](../LICENSE) です。単一 HTML 版のヘッダーにある「ライセンス」から、オフラインで第三者表示と当該版の構成を確認できます。両版をビルドした後に `npm run package:release` を実行すると、表示内容を検査し、版別の CycloneDX SBOM と SHA256SUMS を含むリリース一式を生成します。
