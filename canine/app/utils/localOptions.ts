import config from "../clang-wasm.json";
import { resolveCompilerInfo } from "~/hooks/compilerList";
import { reduceCompileOptions } from "./reduceCompileOptions";

export const localCompiler = resolveCompilerInfo(config);

export function localFlags(switches: Record<string, string | boolean>, raw = "") {
  const flags = reduceCompileOptions<string[]>(switches, localCompiler, [],
    (sw, acc) => [...acc, sw.displayFlags],
    (sw, value, acc) => [...acc, sw.options.find(opt => opt.name === value)?.displayFlags ?? ""]
  );
  return [...flags.flatMap(flag => flag.split(" ")), ...raw.split(/\r?\n/)].filter(Boolean);
}
