import { EditorView } from '@codemirror/view';
import { CompletionContext } from '@codemirror/autocomplete';
import { createLanguageServerExtension } from '../app/clangd/codemirror-languageserver';

function checkText(dom, expected, feature) {
  if (!dom || dom.childElementCount || dom.textContent !== expected) {
    throw Error(feature + ' must contain literal text only');
  }
}

async function run() {
  // Markup is inert even if the server ignores the requested plaintext format.
  const raw = '<b>name</b> & std::vector<int>\n<a href="#local">link</a>';
  const markdown = {kind: 'markdown', value: '**example**\n' + raw};
  let plugin;
  const client = {
    ready: true,
    capabilities: {hoverProvider: true, completionProvider: {}, signatureHelpProvider: {}},
    attachPlugin(p) { plugin = p; },
    detachPlugin() {},
    textDocumentDidOpen() {},
    textDocumentHover: () => ({contents: [raw, {language: 'cpp', value: 'T<U>'}]}),
    textDocumentCompletion: () => [{label: 'foo', insertText: 'foo', documentation: markdown}],
    textDocumentSignatureHelp: () => ({signatures: [{
      label: 'foo(int x)', documentation: {kind: 'plaintext', value: raw},
      parameters: [{label: 'int x', documentation: markdown}],
    }]}),
  };
  const view = new EditorView({
    doc: 'foo',
    extensions: createLanguageServerExtension({client, documentUri: 'file:///main.cpp', languageId: 'cpp'}),
  });
  try {
    const pos = {line: 0, character: 3};
    const hover = await plugin.requestHoverTooltip(view, pos);
    checkText(hover.create(view).dom, raw + '\n\nT<U>', 'hover');
    const context = new CompletionContext(view.state, 3, true);
    const completion = await plugin.requestCompletion(context, pos, {triggerKind: 1});
    checkText(completion.options[0].info(), markdown.value, 'completion');
    const help = await plugin.requestSignatureHelp(view, '(', false);
    const signature = help.tooltip.create(view).dom;
    const docs = signature.querySelectorAll('.documentation');
    checkText(docs[0], markdown.value, 'parameter');
    checkText(docs[1], raw, 'signature');
    if (signature.querySelector('strong')?.textContent !== 'int x') throw Error('highlight lost');
  } finally {
    view.destroy();
  }
}

run().then(() => { document.body.textContent = 'PASS'; })
  .catch(error => { document.body.textContent = String(error); });
