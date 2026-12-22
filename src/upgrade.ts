import { importBoard, toGraph, type Graph } from '@foldot/react';

const stores = ['boards', 'graphs', 'titles', 'versionInfo', 'versions'] as const;
function request<T>(q: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
}

// A v3/v4 workspace is recognizable by its complete store layout and the
// graph namespace matching its database name. Leave other applications alone.
async function previousWorkspace(db: IDBDatabase) {
  if (!indexedDB.databases) return;
  const candidates = (await indexedDB.databases()).filter(
    (info) =>
      info.name &&
      info.name !== db.name &&
      /^[a-z][a-z0-9-]{1,39}$/.test(info.name) &&
      (info.version === 3 || info.version === 4),
  );
  for (const info of candidates) {
    const q = indexedDB.open(info.name!);
    q.onupgradeneeded = () => q.transaction?.abort();
    const old = await request(q).catch(() => undefined);
    if (!old) continue;
    const names = stores.slice(0, old.version === 3 ? 3 : 5);
    if (
      old.objectStoreNames.length === names.length &&
      names.every((s) => old.objectStoreNames.contains(s))
    ) {
      const graph = (await request(old.transaction('graphs').objectStore('graphs').openCursor()))?.value;
      if (
        graph?.contract === old.name + '.board/1' &&
        Array.isArray(graph.entities) &&
        Array.isArray(graph.relations)
      )
        return old;
    }
    old.close();
  }
}

// Copy complete local history once. A failed import leaves both databases intact.
export async function upgradeWorkspace(db: IDBDatabase) {
  const count = await request(db.transaction('boards').objectStore('boards').count());
  if (count) return;
  const old = await previousWorkspace(db);
  if (!old) return;
  try {
    const names = stores.filter((s) => old.objectStoreNames.contains(s));
    const read = old.transaction(names);
    const copies = await Promise.all(
      names.map(async (name) => {
        const store = read.objectStore(name);
        const [keys, values] = await Promise.all([request(store.getAllKeys()), request(store.getAll())]);
        const convert = (graph: Graph) => toGraph(importBoard(graph, old.name));
        if (name === 'graphs') for (const [i, graph] of values.entries()) values[i] = convert(graph);
        if (name === 'versions') for (const version of values) version.data = convert(version.data);
        return { name, keys, values };
      }),
    );
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(names, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      const check = tx.objectStore('boards').count();
      check.onsuccess = () => {
        if (check.result) return;
        for (const { name, keys, values } of copies) {
          const store = tx.objectStore(name);
          keys.forEach((key, i) => store.add(values[i], key));
        }
      };
    });
    try {
      const density = localStorage.getItem(old.name + ':toolbar-density');
      if (density && !localStorage.getItem('foldot:toolbar-density'))
        localStorage.setItem('foldot:toolbar-density', density);
      const participant = sessionStorage.getItem(old.name + '-participant');
      if (participant && !sessionStorage.getItem('foldot-participant'))
        sessionStorage.setItem('foldot-participant', participant);
    } catch {
      /* Storage preferences are optional. */
    }
  } finally {
    old.close();
  }
}
