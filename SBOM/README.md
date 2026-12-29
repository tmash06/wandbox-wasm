# Wandbox WASM の構成とライセンス

Wandbox 本体と本 fork 独自の追加・改造部分は [Boost Software License 1.0（BSL-1.0）](../LICENSE) です。第三者部分には個別のライセンスが適用されます。独自部分のライセンス指定は第三者部分の許諾を変更しません。

## 配布物別の一覧

| 配布物 | CycloneDX 1.5 | 件数 | 対象 |
|---|---|---:|---|
| Lite | release/lite.cdx.json | 93 | 共通部分 |
| Full | release/full.cdx.json | 117 | 共通部分と補完機能 |
| GitHub Pages | dist-github-pages/pages.cdx.json | 118 | Full 相当と coi-serviceworker |

- [components.csv](components.csv) は両 HTML の構成をまとめた台帳です。「フルのみ」は補完を含む Pages にも該当します。同一ソフトウェアでも別の版を使う場合は別の行です。Pages 用の CSV はビルド時に生成します。
- [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt) はライセンス原文、出典、帰属表示を収録しています。各 HTML には当該版の一覧と全版共通の原文集を内蔵します。Pages はさらに [coi-serviceworker の LICENSE](../canine/pages/LICENSE) を含めます。
- [npm-lock.csv](npm-lock.csv) は package-lock.json に基づく依存関係の参考調査です。導入・検出列は初期調査時の記録です。開発専用、任意依存、他 OS 向けも含みます。
- [ビルド手順](../docs/development.md) に従うと版別 SBOM を再生成できます。Vite の出力モジュールに含まれる npm 依存の名前と版を台帳と照合します。Worker、フォント、生成 CSS、静的リンク、補完用ヘッダーなどは手動調査で補っています。変更時には台帳、原文集、固定ハッシュを再点検してください。
- HTML 版の SBOM の SHA-256 は最終 HTML、Pages 版は index.html が対象です。バイナリ入力の検証値は [assets.sha256](../canine/assets.sha256) にあります。SBOM は配布関連の構成一覧であり、完全な依存グラフや全ファイルの網羅的監査証明ではありません。

## 出典と未確定事項

- **YoWASP**　[@yowasp/clang の npm 配布物](https://registry.npmjs.org/@yowasp%2fclang/22.0.0-git20695-13) は ISC、[対応すると推定した上流](https://codeberg.org/YoWASP/clang/src/commit/36ccffbca647c590fe607a5221cfd8a9b0127aa4) の LICENSE.txt と README は Apache-2.0 です。README、ビルド番号、WASM 内の LLVM コミットが一致します。npm アーカイブには独立した ISC 原文がなく、同じ著者の runtime の ISC 表示を参考併記しました。選択式の許諾とは断定していません。厳密な適用範囲と権利表示には配布元の確認が必要です。LLVM 本体は Apache-2.0 WITH LLVM-exception です。
- **WASI**　[実行側 SDK 32](https://github.com/WebAssembly/wasi-libc/tree/2fc32bc81b9f07f8d9525edea59bfbaf760c06d6) と [補完側 SDK 22](https://github.com/WebAssembly/wasi-libc/tree/9e8c542319242a5e536e14e6046de5968d298038) をビルド定義から特定しました。版ごとの LICENSE と一致する共通原文、musl、cloudlibc、musl-fts、emmalloc、dlmalloc の表示を含めています。アロケータ等は最終的なリンクの有無にかかわらず収録しました。
- 台帳の NOASSERTION は YoWASP の表記不一致と wasi-libc の複合条件に使用しています。CycloneDX にはこれらのライセンス式を推定で設定せず、description に説明を含めています。
- **補完用ヘッダー**　[Wandbox 配布版](https://wandbox.org/static/wasm/clangd.wasm) に含まれる Boost と hpplib などは実行時に使えるとは限りません。[phnt の旧版](https://github.com/winsiderss/phnt/blob/2294765456d23f4b16438ccb501570449e2f93d3/ntrtl.h#L2596-L2600) は埋め込みの CURDIR 出典表示と同じ CC BY 4.0 です。正確な移植元コミットは不明です。[Codicons](https://github.com/microsoft/vscode-codicons) はアイコンが CC BY 4.0、コードが MIT です。
- 利用版を特定できない部品や上流の参考原文もあります。現行ツリーと配布物から未使用の Nim モードを除外しました。上流のコミット履歴は保持しています。
