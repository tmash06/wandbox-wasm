# Wandbox WASM 開発者ガイド

## ローカルビルド

Node.js 22、npm、Bash、curl、tar、shasum を使います。macOS または Linux でリポジトリ直下から実行します。

```sh
cd canine
npm ci
npm run assets
npm run build:pages
npm run build:single
npm run build:full
npm run package:release
```

生成先はリポジトリ直下の `dist-github-pages/` と `release/` です。最後のコマンドは両 HTML から Worker を取り出し、C++ のコンパイルと実行を検査して SHA256SUMS を作ります。開発時は資材取得後に `npm run dev` で起動できます。[操作方法と配信条件](../canine/README.md)も参照してください。

`npm run assets` は npm の配布アーカイブと Wandbox の clangd 一式を取得し、[SHA-256 の固定値](../canine/assets.sha256)と照合します。キャッシュ先は `canine/.cache/assets/` です。環境変数 WANDBOX_CACHE で変更できます。Wandbox の配布 URL は固定版ではありません。配布元が差し替わると検証に失敗します。旧ファイルをキャッシュから復元するか、更新内容と互換性を確認してハッシュとライセンス資料を更新してください。

## GitHub Releases で単一 HTML を配布する

1. GitHub の Releases で「Draft a new release」を開きます。
2. このワークフローを含むコミットを対象にタグ（例 `v0.1.0`）を選択または作成し、タイトルと説明を入力します。
3. 「Publish release」を押します。プレリリースにも対応します。
4. Actions → Single HTML release が成功すると、その Release の Assets に `wandbox-lite.html` と `wandbox-full.html` が追加されます。LICENSE、第三者表示、構成一覧、版別の CycloneDX SBOM、SHA256SUMS も添付します。

下書き保存やタグのプッシュだけでは実行されません。再実行時には上記の同名ファイルを置き換えます。リリース名と本文は維持します。private リポジトリの Release はリポジトリを閲覧できる人向けです。

Actions → Single HTML release → Run workflow から実行するとビルドと動作テストだけを行い、Actions の成果物に保存します。Release の作成・更新は行いません。

## GitHub Pages（任意）

自動デプロイは無効です。サイトを公開するときだけ Settings → Pages で GitHub Actions を選び、Actions → GitHub Pages → Run workflow を develop で実行します。

## 本家の更新

本家を `upstream`、このリポジトリを `origin` として管理します。変更を確認してから develop へ取り込みます。

```sh
git fetch upstream
git log --oneline HEAD..upstream/develop
git merge upstream/develop
```

[本家の README](../README.upstream.md) と [本家用のワークフロー](upstream-workflows/) は参考用です。develop の Actions はブラウザ版専用です。本家のサーバー向けワークフローがマージで再追加されていないか確認してください。
