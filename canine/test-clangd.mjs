// Run the real CodeMirror rendering paths against a simulated clangd response.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const chrome = process.env.CHROME_BIN || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const dir = mkdtempSync(join(tmpdir(), 'wandbox-docs-'));
try {
  await build({
    entryPoints: ['test/clangd-documentation.js'],
    bundle: true, platform: 'browser', outfile: join(dir, 'test.js'),
  });
  const html = join(dir, 'test.html');
  writeFileSync(html, '<!doctype html><meta charset="utf-8"><body><script src="test.js"></script>');
  const result = execFileSync(chrome, [
    '--headless', '--no-first-run', '--disable-background-networking',
    '--user-data-dir=' + join(dir, 'profile'), '--dump-dom', pathToFileURL(html).href,
  ], { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] });
  assert.match(result, /<body>PASS<\/body>/);
  console.log('clangd documentation: hover, completion, parameter, signature OK');
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}
