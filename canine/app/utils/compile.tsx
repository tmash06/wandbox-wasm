import { localFlags } from "./localOptions";
import { EditorView } from "@codemirror/view";
import { createSelector } from "@reduxjs/toolkit";
import { useSelector } from "react-redux";

import { getSourceText } from "~/features/actions";
import type { EditorSourceData, EditorViewMap } from "~/features/slice";
import { getStdin } from "~/features/slice";
import type { CompilerList } from "~/hooks/compilerList";
import type { AnyJson, JsonMap } from "~/hooks/fetch";
import type { AppState } from "~/store";
import { getCompileOptions } from "./getCompileOptions";

export type CompileState = {
  currentCompilerName: string;
  currentSwitches: { [name: string]: string | boolean };
  compilerOptionRaw: string;
  runtimeOptionRaw: string;
  title: string;
  description: string;
  sources: EditorSourceData[];
  views: EditorViewMap;
  stdin: string;
  stdinView?: EditorView;
};

const compileStateSelector = createSelector(
  ({ wandbox: { currentCompilerName } }: AppState) => currentCompilerName,
  ({ wandbox: { currentSwitches } }: AppState) => currentSwitches,
  ({ wandbox: { compilerOptionRaw } }: AppState) => compilerOptionRaw,
  ({ wandbox: { runtimeOptionRaw } }: AppState) => runtimeOptionRaw,
  ({ wandbox: { title } }: AppState) => title,
  ({ wandbox: { description } }: AppState) => description,
  ({ wandbox: { sources } }: AppState) => sources,
  ({ wandbox: { views } }: AppState) => views,
  ({ wandbox: { stdin } }: AppState) => stdin,
  ({ wandbox: { stdinView } }: AppState) => stdinView,
  (
    currentCompilerName,
    currentSwitches,
    compilerOptionRaw,
    runtimeOptionRaw,
    title,
    description,
    sources,
    views,
    stdin,
    stdinView
  ) => ({
    currentCompilerName,
    currentSwitches,
    compilerOptionRaw,
    runtimeOptionRaw,
    title,
    description,
    sources,
    views,
    stdin,
    stdinView,
  })
);

export function useCompileStateSelector(): CompileState {
  return useSelector(compileStateSelector);
}

export function createBody(
  state: CompileState,
  compilerList: CompilerList
): JsonMap | null {
  const defaultEditorTab = state.sources.findIndex(
    (s): boolean => s.filename === null
  );
  if (defaultEditorTab === -1) {
    // something wrong
    return null;
  }

  const info = compilerList.compilers.find(
    (c): boolean => c.name === state.currentCompilerName
  );
  if (info === undefined) {
    return null;
  }

  // get options
  const options = getCompileOptions(state.currentSwitches, info);

  return {
    compiler: state.currentCompilerName,
    title: state.title,
    description: state.description,
    code: getSourceText(
      state.sources[defaultEditorTab],
      state.views[state.sources[defaultEditorTab].id]
    ),
    codes: state.sources
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      .map((s, _tab) => ({
        file: s.filename,
        code: getSourceText(s, state.views[s.id]),
      }))
      .filter((x) => x.file !== null),
    options: options.join(","),
    stdin: getStdin(state.stdin, state.stdinView),
    "compiler-option-raw": state.compilerOptionRaw,
    "runtime-option-raw": state.runtimeOptionRaw,
  };
}

export function compile(
  state: CompileState,
  compilerList: CompilerList,
  onRead: (result: AnyJson) => void,
  onComplete: () => void,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onError: (reason: any) => void
): void {
  const body = createBody(state, compilerList);
  if (body === null) {
    return;
  }

  stopCompile();
  const worker = new Worker("/compile.js", {type:"module"});
  let timer = window.setTimeout(() => finish("コンパイル時間超過"), 90000);
  function finish(message?: string) {
    clearTimeout(timer);
    worker.terminate();
    cancel = undefined;
    if (message) onRead({type:"StdErr", data:message+"\n"});
    onComplete();
  }
  cancel = () => finish("停止しました");
  worker.onerror = e => finish(e.message || "Worker error");
  worker.onmessage = ({data}) => {
    if (data.running) {
      clearTimeout(timer);
      timer = window.setTimeout(() => finish("実行時間超過（5秒）"),5000);
    } else if (data.done) finish();
    else onRead(data);
  };
  worker.postMessage({...body, flags: localFlags(state.currentSwitches, state.compilerOptionRaw)});
}
let cancel: (()=>void) | undefined;
export function stopCompile() { cancel?.(); }
