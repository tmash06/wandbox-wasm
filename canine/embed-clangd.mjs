import {build} from 'esbuild';
import {readFileSync as read} from 'node:fs';
import {gzipSync} from 'node:zlib';

// Bundle the LSP transport, leaving the Emscripten module and its thread helper
// as separate modules. Their blob URLs live only inside the LSP worker.
export async function embedClangd(){
  const dir='public/static/wasm/';
  const source=read('app/clangd/main.worker.ts','utf8');
  const start=source.indexOf('    const wasmBase =');
  const end=source.indexOf('    const textEncoder',start);
  if(start<0 || end<start) throw Error('Unexpected clangd loader');
  const init=`
    const moduleUrl=URL.createObjectURL(new Blob([self.assets.js],{type:"text/javascript"}));
    const threadUrl=URL.createObjectURL(new Blob([self.assets.thread],{type:"text/javascript"}));
    const encoded=self.assets.wasm;
    const chunks=[];
    for(let i=0;i<encoded.length;i+=1048576){
      const part=encoded.slice(i,i+1048576);
      const binary=atob(part);
      const bytes=new Uint8Array(binary.length);
      for(let j=0;j<bytes.length;j++) bytes[j]=binary.charCodeAt(j);
      chunks.push(bytes);
    }
    self.assets=null;
    const body=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'));
    const wasmBinary=new Uint8Array(await new Response(body).arrayBuffer());
    self.postMessage({type:'progress',value:1,max:1});
    const {default:Clangd}=await import(moduleUrl);
  `;
  const contents=(source.slice(0,start)+init+source.slice(end))
    .replace('case "init":','case "init": self.assets=ev.data.assets;')
    .replace('thisProgram: "/usr/bin/clangd",','thisProgram: "/usr/bin/clangd", wasmBinary, mainScriptUrlOrBlob:moduleUrl,')
    .replace('return path.endsWith(".wasm") ? wasmDataUrl : `${prefix}${path}`;','return path.endsWith(".wasm") ? "clangd.wasm" : threadUrl;');
  if(contents.includes('wasmDataUrl')) throw Error('Unexpected locateFile');
  const result=await build({stdin:{contents,loader:'ts',resolveDir:'app/clangd'},
    write:false,bundle:true,format:'esm',minify:true,platform:'browser',target:'es2022'});
  const data={worker:result.outputFiles[0].text,js:read(dir+'clangd.js','utf8'),
    // pthreads receive the compiled module and must not resolve paths relative to a blob URL.
    thread:read(dir+'clangd.worker.mjs','utf8').replace('var Module={};','var Module={locateFile:path=>path};')};
  const wasm=gzipSync(read(dir+'clangd.wasm'),{level:6}).toString('base64');
  return `<script type="text/plain" id="lsp-wasm">${wasm}</script>
<script>
const lsp=${JSON.stringify(data).replaceAll('<','\\u003c')};
window.lspURL=URL.createObjectURL(new Blob([lsp.worker],{type:'text/javascript'}));
window.lspFiles=()=>({js:lsp.js,thread:lsp.thread,wasm:document.getElementById('lsp-wasm').textContent});
</script>`;
}
