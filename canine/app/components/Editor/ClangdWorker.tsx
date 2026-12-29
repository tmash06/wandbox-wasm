import {localFlags} from "~/utils/localOptions";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ClangdWorkerState, wandboxSlice } from "~/features/slice";
import { AppState, useAppDispatch } from "~/store";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";

import { ClangdServer } from "~/clangd/ClangdServer";
import { LanguageServerClient, languageServerWithTransport } from "~/clangd/codemirror-languageserver";
import { BrowserMessageReader, BrowserMessageWriter, createMessageConnection } from "vscode-jsonrpc/browser";
import { Button } from "react-bootstrap";

interface ClangdWorkerProps {
  clangdWorker: Worker | null;
  clangdWorkerState: ClangdWorkerState;
  clangdWorkerStatus: string;
  clangdClient: LanguageServerClient | null;
  clangdServer: ClangdServer | null;
  currentSwitches: { [name: string]: string | boolean };
}

function switchesToOptions(currentSwitches: Record<string,string|boolean>) {
  return ["-xc++", ...localFlags(currentSwitches).filter(flag => flag !== "-v")];
}

function getDifference<T>(x: T[], y: T[]): { add: T[]; remove: T[] } {
  const setX = new Set(x);
  const setY = new Set(y);

  const add = y.filter(item => !setX.has(item));
  const remove = x.filter(item => !setY.has(item));

  return { add, remove };
}

function unavailableReason() {
  if (!window.crossOriginIsolated) {
    if (location.protocol === "file:") return "ファイルを直接開くと、clangd が必要とする共有メモリを有効にできません。COOP・COEP を設定した HTTPS または localhost で開いてください。";
    if (!window.isSecureContext) return "安全な接続が必要です。HTTPS または localhost で開いてください。";
    return "クロスオリジン分離が無効です。配信元の COOP・COEP ヘッダーと、埋め込み時の権限設定を確認してください。";
  }
  if (typeof SharedArrayBuffer === "undefined") return "このブラウザでは共有メモリ（SharedArrayBuffer）が無効です。";
  if (typeof Worker === "undefined" || typeof DecompressionStream === "undefined") return "このブラウザは Worker または gzip 展開に対応していません。";
  try {
    new WebAssembly.Memory({initial:1, maximum:1, shared:true});
  } catch {
    return "このブラウザでは WebAssembly の共有メモリを確保できません。";
  }
  return "";
}
const reason = unavailableReason();
const ClangdWorker: React.FC<ClangdWorkerProps> = ({ clangdWorker, clangdWorkerState, clangdWorkerStatus, clangdClient, clangdServer, currentSwitches }): React.ReactElement => {
  const dispatch = useAppDispatch();
  const actions = wandboxSlice.actions;

  const [oldCurrentSwitches, setOldCurrentSwitches] = useState<{ [name: string]: string | boolean }[]>([]);
  useEffect(() => {
    let xs = [...oldCurrentSwitches, currentSwitches];
    if (xs.length > 2) {
      xs = xs.slice(1);
    }
    setOldCurrentSwitches(xs);
  }, [currentSwitches]);

  const loadClangdWorker = useCallback(() => {
    dispatch(actions.setClangdWorkerState("loading"));

    const server = new ClangdServer();
    server.onReady = (worker) => {
      dispatch(actions.setClangdWorkerStatus("clangd · 補完有効（Ctrl + Space）"));
      dispatch(actions.setClangdWorker(worker));
      dispatch(actions.setClangdWorkerState("ready"));
    };
    server.onProgress = (value, max) => {
      if (value !== max) {
        dispatch(actions.setClangdWorkerStatus("clangd 読み込み中 " + Math.floor((value / max) * 100) + " %"));
      } else {
        dispatch(actions.setClangdWorkerStatus("clangd 起動中…"));
      }
    };
    server.onError = (error) => {
      // dispatch(actions.setClangdWorkerStatus("[clangd] Error"));
      // dispatch(actions.setClangdWorkerState("error"));
      console.error(error);
      server.worker?.terminate(); dispatch(actions.setClangdWorkerStatus("コード補完を利用できません。clangd の起動エラー: " + String(error || "Worker を起動できません")));
      dispatch(actions.setClangdWorkerState("error"));
    };
    dispatch(actions.setClangdWorkerStatus("clangd を準備中…"));
    server.start('file:///home/web_user/', switchesToOptions(currentSwitches)).catch(server.onError);
    dispatch(actions.setClangdServer(server));
  }, [currentSwitches]);

  useEffect(() => {
    if (clangdServer === null || clangdClient === null) {
      return;
    }
    clangdServer.onUpdate = () => {
      // clangdClient.update();
      if (oldCurrentSwitches.length < 2) {
        return;
      }
      // oldCurrentSwitches と currentSwitches の差分を送る
      const optDiff = getDifference(switchesToOptions(oldCurrentSwitches[0]), switchesToOptions(oldCurrentSwitches[1]));
      clangdClient.workspaceDidChangeConfiguration({
        settings: {
          clangd: {
            compileFlags: {
              add: optDiff.add,
              remove: optDiff.remove,
            },
          },
        },
      })
      clangdClient.update();
    };
  }, [clangdClient, clangdServer, oldCurrentSwitches]);

  useEffect(() => {
    if (clangdServer === null) {
      return;
    }
    clangdServer.change_compiler_arguments('file:///home/web_user/', switchesToOptions(currentSwitches));
  }, [currentSwitches]);

  const unloadClangdWorker = useCallback(() => {
    clangdClient?.close();
    clangdServer?.worker?.terminate();
    dispatch(actions.setClangdWorker(null));
    dispatch(actions.setClangdClient(null));
    dispatch(actions.setClangdServer(null));
    dispatch(actions.setClangdWorkerState("initial"));
    dispatch(actions.setClangdWorkerStatus(""));
  }, [clangdClient, clangdWorker, clangdServer]);

  useEffect(() => {
    if (clangdWorker === null) {
      dispatch(actions.setClangdClient(null));
      return;
    }
    const client = new LanguageServerClient({
      rootUri: 'file:///home/web_user',
      workspaceFolders: [{
        uri: 'file:///home/web_user',
        name: 'wandbox',
      }],
      connection: createMessageConnection(new BrowserMessageReader(clangdWorker), new BrowserMessageWriter(clangdWorker)),
    });
    dispatch(actions.setClangdClient(client));
  }, [clangdWorker]);

  if (reason) return <div role="status" className="small text-muted p-8px border rounded">
    <strong>コード補完は利用できません。</strong> {reason}
  </div>;
  return (
    <div className="d-flex flex-row align-items-center flex-wrap justify-content-end gap-8px mt-4px small text-muted">
      <span role="status">{clangdWorkerStatus}</span>
      <Button hidden={clangdWorkerState !== "initial"} onClick={loadClangdWorker} size="sm" variant="outline-primary">コード補完を有効化</Button>
      <Button hidden={clangdWorkerState === "initial" || clangdWorkerState === "loading"} size="sm" variant="outline-secondary" onClick={unloadClangdWorker}>{clangdWorkerState === "error" ? "リセット" : "補完をオフ"}</Button>
    </div>
  );
}

export { ClangdWorker };
