import {localCompiler} from "./localOptions";
import {getCompileOptions} from "./getCompileOptions";
import {optionsToSwitch} from "./optionsToSwitch";
import {getSourceText,getStdin,type HistoryDataQuick} from "~/features/slice";
import type {CompileState} from "./compile";

const limit = 1024 * 1024;
const prefix = "#wb1=";
export async function makeLink(state: CompileState) {
  const bytes = new TextEncoder().encode(JSON.stringify({
    compiler: localCompiler.name, version: localCompiler.version,
    options: getCompileOptions(state.currentSwitches,localCompiler).join(","),
    compilerOptionRaw:state.compilerOptionRaw, runtimeOptionRaw:state.runtimeOptionRaw,
    title:state.title,description:state.description,
    stdin:getStdin(state.stdin,state.stdinView),
    sources:state.sources.map(s=>({filename:s.filename,text:getSourceText(s,state.views[s.id])})),
  }));
  if(bytes.length>limit || state.sources.length>128) throw Error("size");
  const compressed = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  const buffer = new Uint8Array(await new Response(compressed).arrayBuffer());
  let binary="";
  for(const byte of buffer) binary+=String.fromCharCode(byte);
  const encoded=btoa(binary).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  return (location.protocol==="file:" ? location.href.split("#")[0] : location.origin+location.pathname)+prefix+encoded;
}

async function decode(hash:string):Promise<HistoryDataQuick> {
  if(!hash.startsWith(prefix)||hash.length>limit*1.5) throw Error();
  const binary=atob(hash.slice(prefix.length).replaceAll("-","+").replaceAll("_","/"));
  const reader=new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))]).stream()
    .pipeThrough(new DecompressionStream("gzip")).getReader();
  const chunks:Uint8Array[]=[];
  let size=0;
  while(true){
    const {value,done}=await reader.read();
    if(done) break;
    size+=value.length;
    if(size>limit){await reader.cancel();throw Error();}
    chunks.push(value);
  }
  const x=JSON.parse(await new Blob(chunks).text());
  if(x.compiler!==localCompiler.name || x.version!==localCompiler.version ||
    ![x.options,x.compilerOptionRaw,x.runtimeOptionRaw,x.title,x.description,x.stdin].every(v=>typeof v==="string") ||
    !Array.isArray(x.sources)||x.sources.length>128) throw Error();
  const names=new Set();
  const sources=x.sources.map(({filename,text}:{filename:unknown,text:unknown})=>{
    if((filename!==null && (typeof filename!=="string" || !filename)) ||
      names.has(filename)||typeof text!=="string") throw Error();
    names.add(filename);
    return {filename,text};
  });
  if(!names.has(null)) throw Error();
  return {type:"quick",id:0,createdAt:Date.now(),currentLanguage:"C++",
    currentCompilerName:localCompiler.name,displayName:localCompiler.displayName,
    version:localCompiler.version,currentSwitches:optionsToSwitch(x.options,localCompiler),
    compilerOptionRaw:x.compilerOptionRaw,runtimeOptionRaw:x.runtimeOptionRaw,
    sources,currentTab:sources.findIndex((s:{filename:string|null})=>s.filename===null),
    title:x.title,description:x.description,stdin:x.stdin,results:[]};
}
export async function readLink(){
  if(!location.hash.startsWith("#wb")) return null;
  try{return await decode(location.hash)}catch{return "invalid" as const}
}
