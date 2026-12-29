import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const html=readFileSync(process.argv[2],'utf8');
const worker=html.split('id="compiler" type="text/plain">')[1].split('</script>')[0];
const resources=JSON.parse(html.split('window.singleAssets=')[1].split(';\nconst workerURL')[0]);
import {Worker} from 'node:worker_threads';
const w=new Worker(`const {parentPort}=require('node:worker_threads'); globalThis.self=globalThis;globalThis.postMessage=m=>parentPort.postMessage(m);console.log=()=>{};console.error=()=>{};
`+worker+`
parentPort.on("message",data=>self.onmessage({data}));`,{eval:true});
const timeout = setTimeout(() => { throw Error('Compiler timed out'); }, 120000);
let output = '', status;
w.on('message', m => {
  if (m.type === 'StdOut') output += m.data;
  if (m.type === 'ExitCode') status = m.data;
  if (m.type === 'StdErr' || m.type === 'CompilerMessageE') console.error(m.data);
  if (m.done) {
    assert.equal(status, '0');
    assert.equal(output.trim(), '42');
    clearTimeout(timeout);
    w.terminate();
    console.log(process.argv[2], 'OK');
  }
});
w.on('exit', () => assert.equal(output.trim(), '42'));
w.postMessage({resources,request:{code:'#include <iostream>\nint main(){int n;std::cin>>n;std::cout<<n*2<<std::endl;}',codes:[],flags:['-Wall','-Wextra','-std=gnu++2b'],stdin:'21','runtime-option-raw':''}});
