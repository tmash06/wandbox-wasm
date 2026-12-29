import {useState} from "react";
import {Button,Modal,Form} from "react-bootstrap";
import {BoxArrowUp} from "react-bootstrap-icons";
import {useTranslation} from "react-i18next";
import {useCompileStateSelector} from "~/utils/compile";
import {makeLink} from "~/utils/fragment";

export function LocalShare(){
  const state=useCompileStateSelector();
  const {t}=useTranslation();
  const [url,setUrl]=useState("");
  const [error,setError]=useState("");
  const [feedback,setFeedback]=useState("");
  async function open(){
    setFeedback("");
    try{setUrl(await makeLink(state))}
    catch(e){setError(String(e)==="Error: size"?"共有できるのは合計 1 MiB、128 ファイルまでです。":"このブラウザでリンクを生成できませんでした。")}
  }
  async function copy(){
    try{await navigator.clipboard.writeText(url);setFeedback("コピーしました")}
    catch{setFeedback("URL 欄を選択し、手動でコピーしてください。")}
  }
  return <>
    <Button variant="outline-primary" style={{fontWeight:700}} onClick={open}>
      <BoxArrowUp aria-hidden="true"/> <span>{t("permlink.share")}</span>
    </Button>
    <Modal centered show={!!url||!!error} onHide={()=>{setUrl("");setError("")}}>
      <Modal.Header closeButton><Modal.Title>コードを共有</Modal.Title></Modal.Header>
      <Modal.Body>{error || <>
        <p>リンクを知っている人はコード、標準入力、設定、タイトルと説明を読み取れます。実行結果は含まれません。</p>
        <Form.Control aria-label="共有URL" readOnly value={url} onFocus={e=>e.target.select()} onClick={e=>e.currentTarget.select()}/>
        {location.protocol==="file:" && <p className="mt-2 mb-0 small">この URL にはローカルのファイルパスが含まれます。別の端末では同じ HTML を開き、その URL の末尾に # 以降を付けてください。</p>}
        {["localhost","127.0.0.1","[::1]"].includes(location.hostname) && <p className="mt-2 mb-0 small">この URL はローカル用です。別の端末で開くには、同じアプリを起動するか、公開先の URL に # 以降を付けてください。</p>}
        {url.length>8000 && <p>長い URL は送信先で切れることがあります。</p>}
      </>}</Modal.Body>
      {url && <Modal.Footer><span role="status">{feedback}</span><Button onClick={copy}>URL をコピー</Button></Modal.Footer>}
    </Modal>
  </>;
}
