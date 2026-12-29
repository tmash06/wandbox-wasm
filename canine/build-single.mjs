import {checkBundle, licenseDialog} from './licenses.mjs';
import {build as vite} from 'vite';
import {build as esbuild} from 'esbuild';
import paths from 'vite-tsconfig-paths';
import {readFileSync as read, writeFileSync, readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));

const full=process.argv.includes('--full');
const output=full?'../wandbox-full.html':'../wandbox.html';
const template='data:application/json;base64,'+read('public/api/template/clang').toString('base64');
const worker=await esbuild({
  entryPoints:['public/compile.js'],write:false,bundle:true,format:'iife',minify:true,
  platform:'browser',target:'es2022',external:['node:*'],
  define:{'import.meta.url':'"https://embedded.invalid/"','process':'undefined'},
  banner:{js:`
    let embedded;
    self.fetch=async url=>{
      const name=url.pathname.slice(1);
      if(!Object.hasOwn(embedded,name)) throw Error('Unknown embedded resource '+name);
      const encoded=embedded[name];
      const data=Uint8Array.fromBase64 ? Uint8Array.fromBase64(encoded) :
        Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
      const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream,{headers:{'Content-Type':name.endsWith('.wasm')?'application/wasm':'application/octet-stream'}});
    };
  `},
  footer:{js:`const compile=self.onmessage;self.onmessage=e=>{embedded=e.data.resources;compile({data:e.data.request})};`}
});
const single={
  name:'standalone',enforce:'pre',
  transform(code,id){
    if(full && id.endsWith('/clangd/ClangdServer.ts')) return code
      .replace('import clangdWorkerUrl from "~/clangd/main.worker?worker&url";','const clangdWorkerUrl=window.lspURL;')
      .replace('type: "init",','type: "init", assets:window.lspFiles(),');
    if(!full && id.endsWith('/Editor/ClangdWorker.tsx'))return 'export const ClangdWorker=()=>null';
    if(id.endsWith('/app/local.tsx'))return code.replaceAll('createBrowserRouter','createMemoryRouter');
    if(id.endsWith('/components/Header.tsx'))return code.replace('href="/"','href={location.href.split("#")[0]}')
      .replace('<NavDropdown title={t("header.language")}', `<Nav.Link as="button" type="button" onClick={()=>document.getElementById("wb-licenses").showModal()}>ライセンス</Nav.Link><NavDropdown title={t("header.language")}`);
    if(id.endsWith('/components/Compiler.tsx'))return code.replace('`/api/template/${template}`',JSON.stringify(template));
    if(id.endsWith('/utils/compile.tsx'))return code
      .replace('new Worker("/compile.js", {type:"module"})','window.singleWorker()')
      .replace('worker.postMessage({...body, flags: localFlags(state.currentSwitches, state.compilerOptionRaw)});',
        'worker.postMessage({resources:window.singleAssets,request:{...body,flags:localFlags(state.currentSwitches,state.compilerOptionRaw)}});');
  }
};
const result=await vite({configFile:false,publicDir:false,plugins:[single,paths()],
  build:{write:false,assetsInlineLimit:Infinity,cssCodeSplit:false,target:'es2022',
    rollupOptions:{output:{inlineDynamicImports:true}}}});
const edition=full?'full':'lite';
checkBundle(result,edition);
const js=result.output.find(f=>f.type==='chunk').code;
const css=result.output.find(f=>f.fileName.endsWith('.css')).source;
if(!js.includes('wb-licenses')||!js.includes('singleWorker')||!js.includes('singleAssets')||js.includes('/compile.js')||js.includes('/api/template/'))throw Error('Unexpected external reference');
const dir='public/vendor/clang/gen/';
const assets={};
for(const file of readdirSync(dir).filter(f=>/\.(wasm|tar)$/.test(f))){
  assets[file]=gzipSync(read(dir+file),{level:9}).toString('base64');
}
const script=s=>s.replace(/<\/script/gi,'<\\/script');
const lsp=full?await (await import('./embed-clangd.mjs')).embedClangd():'';
if(full && !js.includes('lspFiles'))throw Error('Missing embedded LSP');
const html=`<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Wandbox WASM</title><style>${css}</style></head><body>
${licenseDialog(edition)}
<div id="root">Wandbox WASM を起動中…</div>
<script id="compiler" type="text/plain">${script(worker.outputFiles[0].text)}</script>
<script>
window.singleAssets=${JSON.stringify(assets)};
const workerURL=URL.createObjectURL(new Blob([document.getElementById("compiler").textContent],{type:'text/javascript'}));
window.singleWorker=()=>new Worker(workerURL);
</script>
${lsp}
<script type="module">${script(js)}</script></body></html>`;
writeFileSync(output,html);
console.log('Created',output,Buffer.byteLength(html),'bytes');
