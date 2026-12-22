import { type DocumentData, Board, toGraph, parseBoard, importBoard } from '@foldot/react';
export function openDB() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('foldot', 4);
    request.onupgradeneeded = () => {
      for (const name of ['boards', 'titles', 'graphs', 'versions', 'versionInfo'])
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}
type Head = { revision: number; bytes?: Uint8Array };
export function load(db: IDBDatabase, key: string) {
  return new Promise<Head>((resolve, reject) => {
    const tx = db.transaction(['boards', 'titles']);
    const bytes = tx.objectStore('boards').get(key);
    const entry = tx.objectStore('titles').get(key);
    tx.oncomplete = () => resolve({ bytes: bytes.result, revision: entry.result?.revision ?? 0 });
    tx.onabort = () => reject(tx.error);
  });
}
// Read the local board head and write the new graph in a single transaction.
// A stale tab must merge the committed checkpoint before replacing it.
export function persist(
  db: IDBDatabase,
  key: string,
  board: Board,
  expected = 0,
  merge?: (b: Uint8Array) => void,
) {
  return new Promise<number>((resolve, reject) => {
    const local = !key.startsWith('room:');
    const tx = db.transaction(['boards', 'titles', 'graphs'], 'readwrite', { durability: 'strict' });
    let revision = expected;
    let previous: Entry | undefined;
    const write = (bytes?: Uint8Array) => {
      try {
        if (bytes) {
          if (!merge) throw Error('Board already exists');
          merge(bytes);
        }
        const graph = board.graph();
        if (local)
          tx.objectStore('titles').put(
            { ...previous, key, title: board.get().title, updated: Date.now(), revision: ++revision },
            key,
          );
        tx.objectStore('boards').put(board.snapshot(), key);
        tx.objectStore('graphs').put(graph, key);
        tx.commit();
      } catch (e) {
        tx.abort();
        reject(e);
      }
    };
    tx.oncomplete = () => resolve(revision);
    tx.onabort = () => reject(tx.error);
    if (!local) {
      write();
      return;
    }
    const q = tx.objectStore('titles').get(key);
    q.onsuccess = () => {
      previous = q.result;
      revision = q.result?.revision ?? 0;
      if (revision === expected) {
        write();
        return;
      }
      const read = tx.objectStore('boards').get(key);
      read.onsuccess = () => write(read.result);
    };
  });
}

export function saveUpdates(
  db: IDBDatabase,
  key: string,
  board: Board,
  head: number,
  status: (value: string) => void,
) {
  const channel =
    !key.startsWith('room:') && typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel('foldot-local-' + key)
      : null;
  let dirty = false,
    merging = false,
    running = false,
    queued = false,
    disposed = false;
  const merge = (bytes: Uint8Array) => {
    merging = true;
    try {
      board.merge(bytes);
    } finally {
      merging = false;
    }
  };
  async function refresh() {
    if (dirty || disposed) return;
    try {
      const state = await load(db, key);
      if (!dirty && !disposed && state.bytes && state.revision > head) {
        merge(state.bytes);
        head = state.revision;
      }
    } catch {
      if (!disposed) status('Reload needed');
    }
  }
  if (channel) channel.onmessage = refresh;
  async function flush() {
    if (running) return;
    running = true;
    while (queued) {
      queued = false;
      try {
        head = await persist(db, key, board, head, merge);
        if (!disposed) channel?.postMessage(head);
        if (!queued) {
          dirty = false;
          status('Saved');
        }
      } catch {
        if (!queued) status('Save failed');
      }
    }
    running = false;
  }
  const changed = () => {
    if (merging) return;
    dirty = true;
    queued = true;
    status('Saving');
    void flush();
  };
  const protect = (e: BeforeUnloadEvent) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  };
  const off = board.subscribe(changed);
  window.addEventListener('beforeunload', protect);
  if (channel) {
    window.addEventListener('focus', refresh);
    void refresh();
  }
  return {
    retry: changed,
    stop() {
      disposed = true;
      off();
      channel?.close();
      window.removeEventListener('focus', refresh);
      window.removeEventListener('beforeunload', protect);
    },
  };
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

export type Entry = { key: string; title: string; updated: number; starred?: boolean; archived?: boolean };
export function recent(db: IDBDatabase) {
  return new Promise<Entry[]>((resolve, reject) => {
    const q = db.transaction('titles').objectStore('titles').getAll();
    q.onsuccess = () => resolve(q.result.sort((a, b) => b.updated - a.updated));
    q.onerror = () => reject(q.error);
  });
}

export type Version = { id: string; name: string; time: number };
export async function checkpoints(db: IDBDatabase, key: string) {
  return new Promise<Version[]>((resolve, reject) => {
    const q = db
      .transaction('versionInfo')
      .objectStore('versionInfo')
      .getAll(IDBKeyRange.bound([key], [key, []]));
    q.onsuccess = () =>
      resolve(q.result.map(({ id, name, time }) => ({ id, name, time })).sort((a, b) => b.time - a.time));
    q.onerror = () => reject(q.error);
  });
}
export function writeCheckpoint(db: IDBDatabase, key: string, board: Board, name: string) {
  const id = crypto.randomUUID();
  const data = board.graph();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['versions', 'versionInfo'], 'readwrite', { durability: 'strict' });
    tx.objectStore('versions').add({ data }, [key, id]);
    tx.objectStore('versionInfo').add({ id, name, time: Date.now() }, [key, id]);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}
export function readCheckpoint(db: IDBDatabase, key: string, id: string) {
  return new Promise<DocumentData>((resolve, reject) => {
    const q = db.transaction('versions').objectStore('versions').get([key, id]);
    q.onsuccess = () => {
      try {
        resolve(parseBoard(q.result.data));
      } catch (e) {
        reject(e);
      }
    };
    q.onerror = () => reject(q.error);
  });
}

export function organize(db: IDBDatabase, key: string, change: Pick<Entry, 'starred' | 'archived'>) {
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('titles', 'readwrite');
    const store = tx.objectStore('titles');
    const q = store.get(key);
    q.onsuccess = () => {
      if (!q.result) {
        tx.abort();
        return;
      }
      store.put({ ...q.result, ...change }, key);
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}
export function boardPreview(db: IDBDatabase, key: string) {
  return new Promise<DocumentData>((resolve, reject) => {
    const q = db.transaction('graphs').objectStore('graphs').get(key);
    q.onerror = () => reject(q.error);
    q.onsuccess = () => {
      try {
        resolve(parseBoard(q.result));
      } catch (e) {
        reject(e);
      }
    };
  });
}

export async function backupDevice(db: IDBDatabase) {
  const tx = db.transaction(['titles', 'graphs', 'versionInfo', 'versions']);
  const boards: {
    starred: boolean;
    archived: boolean;
    graph: unknown;
    versions: { time: number; name: string; graph: unknown }[];
  }[] = [];
  return new Promise<string>((resolve, reject) => {
    const q = tx.objectStore('titles').getAll();
    q.onsuccess = () => {
      for (const { key, starred, archived } of q.result) {
        if (key !== 'welcome' && !/^[a-f0-9-]{36}$/.test(key)) continue;
        const item: (typeof boards)[number] = {
          starred: !!starred,
          archived: !!archived,
          graph: undefined,
          versions: [],
        };
        boards.push(item);
        const graph = tx.objectStore('graphs').get(key);
        graph.onsuccess = () => {
          item.graph = graph.result;
        };
        const info = tx.objectStore('versionInfo').getAll(IDBKeyRange.bound([key], [key, []]));
        info.onsuccess = () => {
          for (const v of info.result) {
            const version = tx.objectStore('versions').get([key, v.id]);
            version.onsuccess = () =>
              item.versions.push({ time: v.time, name: v.name, graph: version.result?.data });
          }
        };
      }
    };
    tx.onabort = () => reject(tx.error);
    tx.oncomplete = () => {
      try {
        for (const b of boards) {
          parseBoard(b.graph);
          for (const v of b.versions) parseBoard(v.graph);
        }
        const json = JSON.stringify({ format: 'foldot.backup/1', boards });
        if (new Blob([json]).size > 128 * 1024 * 1024) throw Error('Backup exceeds 128 MiB');
        resolve(json);
      } catch (e) {
        reject(e);
      }
    };
  });
}
export function restoreDevice(db: IDBDatabase, text: string, filename?: string) {
  const input = JSON.parse(text);
  const source = filename?.match(/\.([a-z][a-z0-9-]{1,39})-backup$/i)?.[1]?.toLowerCase();
  if (
    (input?.format !== 'foldot.backup/1' && (!source || input?.format !== source + '.backup/1')) ||
    !Array.isArray(input.boards) ||
    !input.boards.length
  )
    throw Error('Invalid backup');
  const tx = db.transaction(['titles', 'graphs', 'boards', 'versions', 'versionInfo'], 'readwrite', {
    durability: 'strict',
  });
  return new Promise<number>((resolve, reject) => {
    tx.onabort = () => reject(tx.error);
    tx.oncomplete = () => resolve(input.boards.length);
    try {
      for (const item of input.boards) {
        const key = crypto.randomUUID();
        const data = importBoard(item.graph, source);
        const board = new Board({ ...data, title: data.title + ' · Restored' });
        try {
          tx.objectStore('boards').add(board.snapshot(), key);
          tx.objectStore('graphs').add(board.graph(), key);
          tx.objectStore('titles').add(
            {
              key,
              title: board.get().title,
              updated: Date.now(),
              revision: 1,
              starred: !!item.starred,
              archived: !!item.archived,
            },
            key,
          );
        } finally {
          board.destroy();
        }
        if (!Array.isArray(item.versions)) throw Error('Invalid versions');
        for (const version of item.versions) {
          const { name, time } = version,
            id = crypto.randomUUID();
          if (typeof name !== 'string' || name.length > 100 || !Number.isFinite(time))
            throw Error('Invalid version');
          const graph = toGraph(importBoard(version.graph, source));
          tx.objectStore('versions').add({ data: graph }, [key, id]);
          tx.objectStore('versionInfo').add({ id, name, time }, [key, id]);
        }
      }
    } catch (e) {
      tx.abort();
      reject(e);
    }
  });
}
