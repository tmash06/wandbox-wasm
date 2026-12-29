import { runClang } from './vendor/clang/gen/bundle.js';
import { WASI, File, OpenFile, ConsoleStdout } from './vendor/wasi/dist/index.js';

self.onmessage = async ({data: request}) => {
  let length = 0;
  function stream(type) {
    const decoder = new TextDecoder();
    return bytes => {
      length += bytes?.length || 0;
      if (length > 65536) throw Error('出力上限 64 KiB を超えました');
      const data = decoder.decode(bytes ?? undefined, {stream: !!bytes});
      if (data) postMessage({type,data});
    };
  }
  try {
    const files = {'main.cpp':request.code};
    const sources = ['main.cpp'];
    for (const {file,code} of request.codes) {
      if (!/^[\w][\w.+-]*$/.test(file) || file in files || file==='main.wasm')
        throw Error('ファイル名が使用できません: '+file);
      files[file]=code;
      if (/\.(cpp|cc|cxx)$/.test(file)) sources.push(file);
    }
    const flags = request.flags;
    const result = await runClang(['clang++',...sources,'-o','main.wasm',...flags],files,{
      stdout:stream('CompilerMessageS'),stderr:stream('CompilerMessageE'),decodeASCII:false
    });
    postMessage({running:true});
    const args=request['runtime-option-raw'].split(/\r?\n/).filter(Boolean);
    const wasi=new WASI(['main',...args],[],[
      new OpenFile(new File(new TextEncoder().encode(request.stdin))),
      new ConsoleStdout(stream('StdOut')),new ConsoleStdout(stream('StdErr'))
    ]);
    const {instance}=await WebAssembly.instantiate(result['main.wasm'],{wasi_snapshot_preview1:wasi.wasiImport});
    postMessage({type:'ExitCode',data:String(wasi.start(instance))});
  } catch (e) {
    postMessage({type:'StdErr',data:String(e)+'\n'});
    postMessage({type:'ExitCode',data:String(e.code||1)});
  } finally {
    postMessage({done:true});
  }
};
