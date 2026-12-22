import { useEffect, useRef, useState } from 'react';
import { BoardViewer, type DocumentData, download, vector, projectScene, firstSheet } from '@foldot/react';
import { backupDevice, restoreDevice, boardPreview, organize, recent, type Entry } from './storage';

function Thumbnail({ db, item }: { db: IDBDatabase; item: Entry }) {
  const el = useRef<HTMLDivElement>(null);
  const [url, display] = useState('');
  useEffect(() => {
    let active = true,
      objectURL = '';
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      boardPreview(db, item.key)
        .then((data) => {
          if (!active) return;
          const page = data.pages?.[0] ?? firstSheet;
          const items = data.shapes.filter((s) => (s.page ?? firstSheet.id) === page.id);
          if (!items.length || items.length > 2500) return;
          const { svg } = vector(projectScene(items));
          objectURL = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
          display(objectURL);
        })
        .catch(() => {});
    });
    observer.observe(el.current!);
    return () => {
      active = false;
      observer.disconnect();
      if (objectURL) URL.revokeObjectURL(objectURL);
    };
  }, [db, item.key, item.updated]);
  return (
    <div className="thumbnail" aria-hidden="true" ref={el}>
      {url ? (
        <img src={url} alt="" />
      ) : (
        <svg width="44" height="44" viewBox="0 0 44 44" fill="#b5d8d5">
          <rect x="4" y="6" width="24" height="24" rx="4" />
          <rect x="15" y="15" width="24" height="24" rx="4" stroke="#f1f4f8" strokeWidth="3" />
        </svg>
      )}
    </div>
  );
}
export function Boards({
  db,
  close,
  create,
  insert,
  duplicate,
  shared,
}: {
  db: IDBDatabase;
  close: () => void;
  create: () => void;
  insert: (doc: DocumentData) => void;
  duplicate: (doc: DocumentData) => void;
  shared: boolean;
}) {
  const [preview, inspect] = useState<DocumentData>();
  const [confirm, ask] = useState(false);
  function back() {
    ask(false);
    inspect(undefined);
  }
  async function previewBoard(item: Entry) {
    report('');
    working(true);
    try {
      const data = await boardPreview(db, item.key);
      if (ref.current?.open) inspect(data);
    } catch {
      report('Unable to preview this board. Open it once to refresh the local copy.');
    } finally {
      working(false);
    }
  }
  const ref = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [busy, working] = useState(false);
  const [entries, show] = useState<Entry[]>([]);
  const [filter, tab] = useState('Recent');
  const [query, search] = useState('');
  const [error, report] = useState('');
  const reload = () =>
    recent(db)
      .then(show)
      .catch(() => report('Unable to read saved boards.'));
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    void reload();
    return () => d.close();
  }, [db]);
  const visible = entries.filter(
    (e) =>
      (filter === 'Archived' ? e.archived : !e.archived && (filter !== 'Starred' || e.starred)) &&
      e.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  async function update(item: Entry, field: 'archived' | 'starred') {
    try {
      await organize(db, item.key, { [field]: !item[field] });
      await reload();
    } catch {
      report('Unable to save this change.');
    }
  }
  return (
    <dialog
      className={preview ? 'version-preview' : 'boards'}
      ref={ref}
      aria-label="My boards"
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        if (preview) {
          e.preventDefault();
          back();
        } else close();
      }}
    >
      {preview ? (
        <>
          <header>
            <button autoFocus onClick={back}>
              Back to boards
            </button>
            <strong>{preview.title}</strong>
            <button
              onClick={() => {
                close();
                duplicate(preview);
              }}
            >
              Duplicate
            </button>
            <button
              onClick={() => {
                if (shared && !confirm) {
                  ask(true);
                  return;
                }
                close();
                insert(preview);
              }}
            >
              {confirm ? 'Confirm insertion' : 'Insert into current board'}
            </button>
          </header>
          {confirm && (
            <div className="version-comparison" role="alert">
              Room editors will receive these objects, including original image pixels and widget data. Hidden
              layers and comments are excluded.<button onClick={() => ask(false)}>Cancel</button>
            </div>
          )}
          <div className="version-canvas">
            <BoardViewer data={preview} />
          </div>
        </>
      ) : (
        <>
          <header>
            <h2>My boards</h2>
            <button onClick={create}>New board</button>
            <button aria-label="Close boards" onClick={close}>
              ×
            </button>
          </header>
          <p>Stored in this browser. Export important boards before clearing site data.</p>
          <div className="backup-actions">
            <button
              disabled={busy}
              onClick={async () => {
                working(true);
                report('');
                try {
                  download(
                    new Blob([await backupDevice(db)], { type: 'application/json' }),
                    'Boards.foldot-backup',
                  );
                } catch {
                  report('Unable to create backup. Export large boards individually.');
                } finally {
                  working(false);
                }
              }}
            >
              Back up all
            </button>
            <button disabled={busy} onClick={() => file.current?.click()}>
              Restore backup
            </button>
            <input
              hidden
              accept=".foldot-backup"
              type="file"
              ref={file}
              onChange={async (e) => {
                const backup = e.target.files?.[0];
                e.target.value = '';
                if (!backup) return;
                working(true);
                try {
                  if (backup.size > 128 * 1024 * 1024) throw Error();
                  const count = await restoreDevice(db, await backup.text(), backup.name);
                  report('Restored copies: ' + count);
                  search('');
                  tab('Recent');
                  await reload();
                } catch {
                  report('Restore failed. Use a valid backup under 128 MiB. Existing boards are unchanged.');
                } finally {
                  working(false);
                }
              }}
            />
            <small>Includes local versions and archived boards. Shared rooms are excluded.</small>
          </div>
          <nav>
            {['Recent', 'Starred', 'Archived'].map((name) => (
              <button key={name} aria-pressed={filter === name} onClick={() => tab(name)}>
                {name}
              </button>
            ))}
            <input
              type="search"
              aria-label="Search boards"
              placeholder="Search boards"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </nav>
          {error && <p role="alert">{error}</p>}
          {!visible.length && <p>No boards here</p>}
          <section>
            {visible.map((item) => (
              <article key={item.key}>
                <button
                  className="open-board"
                  aria-label={'Open ' + item.title}
                  onClick={() => {
                    close();
                    location.hash = item.key === 'welcome' ? '' : 'local=' + item.key;
                  }}
                >
                  <Thumbnail db={db} item={item} />
                  <strong>{item.title}</strong>
                </button>
                <footer>
                  <small>{new Date(item.updated).toLocaleDateString()}</small>
                  <button
                    disabled={busy}
                    aria-label={'Preview ' + item.title}
                    onClick={() => previewBoard(item)}
                  >
                    Preview
                  </button>
                  <button
                    aria-label={(item.starred ? 'Unstar ' : 'Star ') + item.title}
                    aria-pressed={!!item.starred}
                    onClick={() => update(item, 'starred')}
                  >
                    {item.starred ? '★' : '☆'}
                  </button>
                  <button onClick={() => update(item, 'archived')}>
                    {item.archived ? 'Restore' : 'Archive'}
                  </button>
                </footer>
              </article>
            ))}
          </section>
        </>
      )}
    </dialog>
  );
}
