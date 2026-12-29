import {checkBundle, writePagesLicenses} from './licenses.mjs';
import {build as vite} from 'vite';
import {build} from 'esbuild';
import paths from 'vite-tsconfig-paths';
import {readFileSync as read, writeFileSync, readdirSync,mkdirSync,copyFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const out='../dist-github-pages/';
mkdirSync(out,{recursive:true});
const write=(name,data)=>writeFileSync(out+name,data);
const copy=(file,name)=>copyFileSync(file,out+name);
const assets={};
function pack(dir,name){
  const bytes=gzipSync(read(dir+name),{level:6});
  const list=assets[name]=[];
  for(let i=0;i<bytes.length;i+=8*1024*1024){
    const part=bytes.subarray(i,i+8*1024*1024);
    const file=name+'-'+createHash('sha256').update(part).digest('hex').slice(0,14)+'.bin';
    list.push(file);write(file,part);
  }
  return createHash("sha256").update(bytes).digest("hex");
}
const gen='public/vendor/clang/gen/',lsp='public/static/wasm/';
for(const file of readdirSync(gen).filter(n=>/\.(wasm|tar)$/.test(n)))pack(gen,file);
const version=pack(lsp,'clangd.wasm');
for(const file of ['clangd.js','clangd.worker.mjs'])copy(lsp+file,file);
const loader=`
const resources=${JSON.stringify(assets)};
const nativeFetch=self.fetch.bind(self);
async function download(name,progress){
  const parts=resources[name];
  const data=[];
  for(const part of parts){
    const res=await nativeFetch('./'+part);
    if(!res.ok)throw Error(part+' HTTP '+res.status);
    data.push(await res.arrayBuffer());
    if(progress)progress(data.length,parts.length);
  }
  return new Blob(data);
}
async function unpack(name,progress,load=download){
  const blob=await load(name,progress);
  return new Response(blob.stream().pipeThrough(new DecompressionStream("gzip")),
    {headers:{"Content-Type":name.endsWith(".wasm")?"application/wasm":"application/octet-stream"}});
}`;
const options={bundle:true,minify:true,format:'esm',platform:'browser',target:'es2022'};
await build({...options,entryPoints:['public/compile.js'],outfile:out+'compile.js',external:['node:*'],
  banner:{js:loader+'\nself.fetch=url=>unpack(url.pathname.split("/").pop());'}});
let src=read('app/clangd/main.worker.ts','utf8');
const start=src.indexOf('    const wasmBase ='),end=src.indexOf('    const textEncoder',start);
if(start<0||end<start)throw Error('Unexpected LSP source');
src="import {loadClangd} from '../../pages/clangd-cache.mjs';\n"+src.slice(0,start)+`
    const {default:Clangd}=await import('./clangd.js');
    const response=await unpack('clangd.wasm',(value,max)=>self.postMessage({type:'progress',value,max}),
      (_,progress)=>loadClangd('${version}',download,progress));
    const wasmBinary=new Uint8Array(await response.arrayBuffer());
`+src.slice(end);
src=src.replace('thisProgram: "/usr/bin/clangd",','thisProgram: "/usr/bin/clangd", wasmBinary,')
  .replace('return path.endsWith(".wasm") ? wasmDataUrl : `\${prefix}\${path}`;','return new URL(path,import.meta.url).href;');
if(src.includes('wasmDataUrl'))throw Error('Unexpected LSP path');
await build({...options,stdin:{contents:src,loader:'ts',resolveDir:'app/clangd'},external:['./clangd.js'],banner:{js:loader},outfile:out+'lsp.js'});
const workerVersion=createHash('sha256').update(read(out+'lsp.js')).digest('hex');
const plugin={name:'pages',enforce:'pre',transform(code,id){
  if(id.endsWith('/app/local.tsx'))return code.replaceAll('createBrowserRouter','createMemoryRouter');
  if(id.endsWith('/clangd/ClangdServer.ts'))return code.replace(/^import clangdWorkerUrl .*;/,`const clangdWorkerUrl="./lsp.js?v=${workerVersion}";`);
  if(id.endsWith('/components/Header.tsx'))return code.replace('href="/"','href="./"').replace('<NavDropdown title={t("header.language")}','<Nav.Link href="./licenses.html" target="_blank" rel="noopener">ライセンス</Nav.Link><NavDropdown title={t("header.language")}');
  if(id.endsWith('/components/Compiler.tsx'))return code.replace('`/api/template/\${template}`','"./template.json"');
  if(id.endsWith('/utils/compile.tsx'))return code.replace('"/compile.js"','"./compile.js"');
}};
const result=await vite({configFile:false,publicDir:false,plugins:[plugin,paths()],base:'./',build:{
  write:false,assetsInlineLimit:Infinity,cssCodeSplit:false,target:'es2022',rollupOptions:{output:{inlineDynamicImports:true}}}});
checkBundle(result,'pages');
const js=result.output.find(f=>f.type==='chunk').code;
for(const key of ['./lsp.js','./compile.js','./licenses.html','./template.json'])if(!js.includes(key))throw Error(key);
write('app.js',js);
write('app.css',result.output.find(f=>f.fileName.endsWith('.css')).source);
copy('public/api/template/clang','template.json');
for(const f of ['boot.js','coi-serviceworker.js'])copy('pages/'+f,f);
write('.nojekyll','');
write('index.html',`<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Wandbox WASM</title>
<script src="./boot.js"></script><script src="./coi-serviceworker.js"></script>
<link rel="stylesheet" href="./app.css"></head><body><div id="root">Wandbox WASM を起動中…</div>
<script type="module" src="./app.js?v=${workerVersion}"></script></body></html>`);
writePagesLicenses(out);
