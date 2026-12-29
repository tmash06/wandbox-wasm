// One compressed module per deployment path. Close before network or CPU work.
async function access(mode, request) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open('wandbox-clangd:' + new URL('.', self.location.href).pathname, 1);
    let blocked = false;
    open.onupgradeneeded = () => open.result.createObjectStore('modules');
    open.onblocked = () => { blocked = true; reject(Error('Database blocked')); };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => blocked ? open.result.close() : resolve(open.result);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('modules', mode);
      const op = request(tx.objectStore('modules'));
      tx.oncomplete = () => resolve(op.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

async function matches(bytes, version) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('') === version;
}

export async function loadClangd(version, download, progress) {
  const key = 'clangd.wasm';
  try {
    const item = await access('readonly', store => store.get(key));
    const bytes = item?.version === version && await item.blob.arrayBuffer();
    if (bytes && await matches(bytes, version)) {
      progress(1, 1);
      // Stream a memory-backed Blob. Chromium can fail streaming an IndexedDB Blob.
      return new Blob([bytes]);
    }
  } catch (error) {
    console.warn('clangd cache read failed', error);
  }
  const blob = await download(key, progress);
  if (!await matches(await blob.arrayBuffer(), version)) throw Error('Invalid clangd.wasm download');
  try {
    await access('readwrite', store => store.put({version, blob}, key));
  } catch (error) {
    console.warn('clangd cache write failed', error);
  }
  return blob;
}
