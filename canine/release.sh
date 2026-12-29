#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p release
cp wandbox.html release/wandbox-lite.html
cp wandbox-full.html LICENSE SBOM/{THIRD-PARTY-NOTICES.txt,components.csv} release/
node --input-type=module <<'JS'
import {writeBom} from './canine/licenses.mjs';
for (const edition of ['lite', 'full']) writeBom(edition, 'release/', 'wandbox-' + edition + '.html');
JS
for file in release/wandbox-{lite,full}.html; do
  node canine/test-single.mjs "$file"
done
cd release
shasum -a 256 wandbox-lite.html wandbox-full.html LICENSE THIRD-PARTY-NOTICES.txt components.csv lite.cdx.json full.cdx.json > SHA256SUMS
