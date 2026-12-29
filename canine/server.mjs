import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {extname} from 'node:path';
const types={'.css':'text/css','.mjs':'text/javascript','.ttf':'font/ttf','.woff2':'font/woff2','.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.js':'text/javascript','.wasm':'application/wasm'};
createServer((req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    const file=new URL('./dist'+(path==='/'?'/index.html':path),import.meta.url);
    const stat=statSync(file);
    if(!stat.isFile()) throw Error();
    res.writeHead(200,{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Content-Type':types[extname(file.pathname)]||'application/octet-stream','Content-Length':stat.size});
    createReadStream(file).pipe(res);
  }catch{res.writeHead(404).end()}
}).listen(8766,'127.0.0.1',()=>console.log('http://127.0.0.1:8766'));
