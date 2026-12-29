import { readFileSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const notices = read('../SBOM/THIRD-PARTY-NOTICES.txt');
const manifest = read('../SBOM/components.csv').trimEnd().split(/\r?\n/);
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const heading = 'ライセンスと著作権表示';

export function inventory(edition) {
  const [header, ...lines] = manifest;
  if (edition === 'pages') {
    lines.push('coi-serviceworker,0.1.7,MIT,Pages,Service Worker,https://github.com/gzuidhof/coi-serviceworker,');
  }
  // The maintained input uses seven unquoted columns. Fail on ambiguous edits.
  const rows = lines.map(line => {
    const row = line.split(',');
    if (row.length !== 7 || line.includes('"')) throw Error('Invalid component row: ' + line);
    return row;
  }).filter(row => edition !== 'lite' || row[3] === '共通');
  const csv = [header, ...rows.map(row => row.join(','))].join('\r\n') + '\r\n';
  return {rows, csv};
}

export function checkBundle(result, edition) {
  const {rows} = inventory(edition);
  const lock = JSON.parse(read('package-lock.json')).packages;
  const modules = result.output.filter(o => o.type === 'chunk').flatMap(o => Object.keys(o.modules));
  for (const id of modules) {
    if (id.includes('/mode-nim.')) throw Error('Unexpected editor mode');
    const path = id.replaceAll('\\', '/').split('?')[0];
    if (!path.includes('/node_modules/')) continue;
    let key = path.slice(path.indexOf('/node_modules/') + 1);
    while (key && !lock[key]) key = key.split('/').slice(0, -1).join('/');
    if (!key) continue;
    const name = key.split('node_modules/').at(-1);
    if (!rows.some(r => r[0] === name && r[1] === lock[key].version)) {
      throw Error('Missing SBOM entry: ' + key + '@' + lock[key].version);
    }
  }
}

export function licenseContent(edition) {
  const pages = edition === 'pages';
  const extra = pages ? '\n==== coi-serviceworker 0.1.7 ====\n' + read('pages/LICENSE') : '';
  const list = inventory(edition).rows.map(([name, version, license, , role, url, note]) =>
    [name, version, license, role, url, note].filter(Boolean).join(' · ')).join('\n\n');
  return `<h2 id="license-heading">${heading}</h2>
<p>Wandbox WASM は非公式改変版です。本体と独自改造部分には Boost Software License 1.0 を適用します。第三者の著作物にはそれぞれのライセンスが適用されます。</p>
<p>NOASSERTION は条件が複合しているか、表記の不一致が残る項目です。</p>
<details><summary>使用ソフトウェア一覧</summary><pre>${escape(list)}</pre></details>
<pre>${escape(notices + extra)}</pre>`;
}

const styles = `font:16px/1.6 system-ui,sans-serif;color:#212529;background:white;text-align:left`;
const pre = 'font:14px/1.55 monospace;white-space:pre-wrap;overflow-wrap:anywhere;max-height:none;color:inherit';
export function licenseDialog(edition) {
  return `<style>
#wb-licenses{${styles};width:min(92vw,960px);max-height:85vh;border:0;border-radius:10px;padding:0}
#wb-licenses::backdrop{background:#15223499}
#wb-licenses article{padding:0 1.5rem 1rem}
#wb-licenses pre{${pre}}
#wb-licenses form{position:sticky;top:0;background:white;text-align:right;padding:.6rem 1rem}
#wb-licenses button{color:white;background:#1463ae;border:0;border-radius:5px;padding:.3rem 1rem}
#wb-licenses summary{cursor:pointer;color:#1463ae;margin-bottom:1rem}
</style>
<dialog id="wb-licenses" aria-labelledby="license-heading"><form method="dialog"><button autofocus>閉じる</button></form>
<article>${licenseContent(edition)}</article></dialog>`;
}

export function writePagesLicenses(out) {
  writeFileSync(out + 'components.csv', inventory('pages').csv);
  writeFileSync(out + 'licenses.html', `<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${heading} | Wandbox WASM</title>
<style>body{${styles};max-width:960px;margin:2rem auto;padding:0 1rem}pre{${pre}}summary{cursor:pointer}</style>
<a href="./">Wandbox WASM</a> · <a href="./components.csv" download>構成一覧 CSV</a> · <a href="./pages.cdx.json" download>SBOM</a>
${licenseContent('pages')}</html>`);
  writeBom('pages', out, 'index.html');
}

export function writeBom(edition, dir, file) {
  const content = readFileSync(dir + file);
  if (edition !== 'pages' && !content.includes(licenseDialog(edition))) {
    throw Error('Rebuild the standalone HTML with the current notices: ' + file);
  }
  const components = inventory(edition).rows.map(([name, version, license, , role, url, note], i) => ({
    type: 'library', 'bom-ref': 'component-' + i, name,
    ...(version !== '不明' && {version}),
    description: [role, note].filter(Boolean).join(' · '),
    ...(license !== 'NOASSERTION' && {licenses: [{expression: license}]}),
    externalReferences: [{type: 'website', url}],
  }));
  const app = {
    type: 'application', name: edition === 'pages' ? 'Wandbox WASM Pages' : file,
    licenses: [{expression: 'BSL-1.0'}],
    hashes: [{alg: 'SHA-256', content: createHash('sha256').update(content).digest('hex')}],
    properties: [{name: 'wandbox:hash-target', value: file}],
  };
  const bom = {bomFormat: 'CycloneDX', specVersion: '1.5', version: 1,
    serialNumber: 'urn:uuid:' + randomUUID(), metadata: {component: app}, components};
  writeFileSync(dir + edition + '.cdx.json', JSON.stringify(bom, null, 2) + '\n');
}
