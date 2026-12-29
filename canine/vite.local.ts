import {statSync} from 'node:fs';
import tsconfigPaths from "vite-tsconfig-paths";
export default {server:{headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}},plugins:[tsconfigPaths()],define:{__WASM_SIZE__:statSync('public/static/wasm/clangd.wasm').size},worker:{format:"es"},build:{outDir:'dist'}};
