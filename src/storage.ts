import { type DocumentData, type Board, toGraph, parseBoard } from '@pinraft/react';
export function openDB() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('pinraft', 3);
    request.onupgradeneeded = () => {
      for (const name of ['boards', 'titles', 'graphs'])
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}
export function load(db: IDBDatabase, key: string) {
  return new Promise<Uint8Array | undefined>((resolve, reject) => {
    const request = db.transaction('boards').objectStore('boards').get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export function persist(db: IDBDatabase, key: string, board: Board) {
  return new Promise<void>((resolve, reject) => {
    const value = board.snapshot(),
      graph = board.graph(),
      title = board.get().title;
    const tx = db.transaction(['boards', 'titles', 'graphs'], 'readwrite', { durability: 'strict' });
    if (!key.startsWith('room:')) tx.objectStore('titles').put({ key, title, updated: Date.now() }, key);
    tx.objectStore('boards').put(value, key);
    tx.objectStore('graphs').put(graph, key);
    tx.commit();
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}
export function encode(doc: DocumentData) {
  const bytes = new TextEncoder().encode(JSON.stringify(toGraph(doc)));
  let raw = '';
  for (let i = 0; i < bytes.length; i += 16384) raw += String.fromCharCode(...bytes.slice(i, i + 16384));
  return btoa(raw);
}
export function decode(s: string): DocumentData {
  return parseBoard(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)))));
}

export type Entry = { key: string; title: string; updated: number };
export function recent(db: IDBDatabase) {
  return new Promise<Entry[]>((resolve, reject) => {
    const q = db.transaction('titles').objectStore('titles').getAll();
    q.onsuccess = () => resolve(q.result.sort((a, b) => b.updated - a.updated));
    q.onerror = () => reject(q.error);
  });
}
