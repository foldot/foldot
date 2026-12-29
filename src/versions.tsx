import { X } from 'kubai-icons-react/line';
import { useMemo, useEffect, useRef, useState } from 'react';
import {
  BoardViewer,
  compareGraphs,
  descendants,
  firstSheet,
  pageFragment,
  toGraph,
  sharedVersions,
  type Board,
  type DocumentData,
} from '@foldot/react';
import { checkpoints, readCheckpoint, writeCheckpoint, type Version } from './storage';
export function Versions({
  db,
  board,
  boardId,
  room,
  live,
  close,
  restore,
  insert,
}: {
  db: IDBDatabase;
  board: Board;
  boardId: string;
  room?: string | null;
  live: boolean;
  close: () => void;
  insert: (doc: DocumentData) => void;
  restore: (doc: DocumentData) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shared, chooseShared] = useState(false);
  const service = useMemo(
    () => (room && shared ? sharedVersions('/versions', room) : undefined),
    [room, shared],
  );
  const [items, list] = useState<Version[]>([]);
  const [preview, inspect] = useState<{ version: Version; saved: DocumentData; current: DocumentData }>();
  const [now, showCurrent] = useState(false);
  const changes = useMemo(
    () => (preview ? compareGraphs(toGraph(preview.saved), toGraph(preview.current)) : undefined),
    [preview],
  );
  const [choice, choose] = useState('');
  const options = useMemo(() => {
    if (!preview || !changes) return [];
    const { shapes, pages } = preview.saved;
    const hidden = descendants(
      shapes,
      shapes.filter((s) => s.hidden).map((s) => s.id),
    );
    const removed = new Set(changes.removed);
    const changed = new Set(changes.changed);
    const labels = new Map((pages ?? [firstSheet]).map((p) => [p.id, p.name]));
    return shapes.flatMap((s) => {
      const key = 'shape:' + s.id;
      if (
        hidden.has(s.id) ||
        s.kind === 'wire' ||
        s.kind === 'comment' ||
        !(removed.has(key) || changed.has(key))
      )
        return [];
      const page = s.page ?? firstSheet.id;
      const label = [
        removed.has(key) ? 'Removed' : 'Changed',
        labels.get(page),
        s.kind,
        (s.name || s.text || s.id).slice(0, 60),
      ].join(' · ');
      return [{ id: s.id, page, label }];
    });
  }, [preview, changes]);
  const selected = options.find((o) => o.id === choice);
  const fragment = useMemo(
    () => (preview && selected ? pageFragment(preview.saved, selected.page, [selected.id]) : undefined),
    [preview, selected],
  );
  const [name, change] = useState('');
  const [pending, wait] = useState(true);
  const [busy, saving] = useState(false);
  const [error, report] = useState('');
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    let active = true;
    report('');
    list([]);
    wait(true);
    const loading = service ? service.list() : checkpoints(db, boardId);
    loading
      .then((rows) => {
        if (active) list(rows);
      })
      .catch(() => {
        if (active) report('Unable to read versions.');
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
    };
  }, [service, boardId, db]);
  async function open(item: Version, view: boolean) {
    if (busy) return;
    saving(true);
    report('');
    try {
      const doc = service ? await service.read(item.id) : await readCheckpoint(db, boardId, item.id);
      if (!dialog.current?.open) return;
      if (view) {
        choose('');
        showCurrent(false);
        inspect({ version: item, saved: doc, current: board.get() });
      } else {
        close();
        restore({ ...doc, title: doc.title + ' · ' + item.name });
      }
    } catch {
      report('Could not read this version.');
    } finally {
      saving(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className={preview ? 'version-preview' : 'versions'}
      aria-label="Version history"
      onCancel={(e) => {
        if (preview) {
          e.preventDefault();
          inspect(undefined);
        } else close();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {preview && changes ? (
        <>
          <header>
            <button autoFocus onClick={() => inspect(undefined)}>
              Back to versions
            </button>
            <strong>{preview.version.name}</strong>
            <button
              onClick={() => {
                close();
                restore({ ...preview.saved, title: preview.saved.title + ' · ' + preview.version.name });
              }}
            >
              {now ? 'Open saved copy' : fragment ? 'Open full board copy' : 'Open copy'}
            </button>
          </header>
          <div className="version-comparison">
            <div className="version-scope">
              <button aria-pressed={!now} onClick={() => showCurrent(false)}>
                Saved version
              </button>
              <button aria-pressed={now} onClick={() => showCurrent(true)}>
                Current snapshot
              </button>
            </div>
            <span>
              Since this version · {changes.added.length} added · {changes.changed.length} changed ·{' '}
              {changes.removed.length} removed
            </span>
          </div>
          {!now && options.length > 0 && (
            <div className="version-recovery">
              <select aria-label="Saved object" value={choice} onChange={(e) => choose(e.target.value)}>
                <option value="">Choose a changed or removed object…</option>
                {options.map((o, i) => (
                  <option key={o.id} value={o.id}>
                    {i + 1}. {o.label}
                  </option>
                ))}
              </select>
              <button
                disabled={!fragment?.shapes.length}
                onClick={() => {
                  if (!fragment) return;
                  insert(fragment);
                  close();
                }}
              >
                {room ? 'Insert copy into room' : 'Insert copy'}
              </button>
              <small>
                <span role="status">
                  {fragment
                    ? `Previewing ${fragment.shapes.length} visible ${fragment.shapes.length === 1 ? 'object' : 'objects'}.`
                    : 'Select an object to preview it.'}
                </span>{' '}
                Copies go to the active page. {room && 'Everyone in the room will see the copy.'}
              </small>
            </div>
          )}
          <div className="version-canvas">
            <BoardViewer
              key={now ? 'now' : 'saved:' + choice}
              data={now ? preview.current : (fragment ?? preview.saved)}
            />
          </div>
        </>
      ) : (
        <>
          <header>
            <strong>Version history</strong>
            <button onClick={close} aria-label="Close history">
              <X trigger="auto" size={16} />
            </button>
          </header>
          {room && (
            <div className="version-scope">
              <button disabled={busy} aria-pressed={!shared} onClick={() => chooseShared(false)}>
                This device
              </button>
              <button disabled={busy} aria-pressed={shared} onClick={() => chooseShared(true)}>
                Shared room
              </button>
            </div>
          )}
          <p>
            {service
              ? 'All room editors can open this saved version, including comments and hidden layers.'
              : 'Saved on this device.'}{' '}
            Open copy creates a new local board and keeps the original.
          </p>
          {service && !live && <p>Wait for Live before saving a room version.</p>}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy || pending || !name.trim() || (service && !live)) return;
              saving(true);
              report('');
              try {
                if (service) {
                  const version = await service.save(name.trim());
                  list((previous) => [version, ...previous.filter((p) => p.id !== version.id)]);
                } else {
                  await writeCheckpoint(db, boardId, board, name.trim());
                  list(await checkpoints(db, boardId));
                }
                change('');
              } catch {
                report(
                  service
                    ? 'Unable to save the shared version. Check connectivity.'
                    : 'Could not save. Check device storage.',
                );
              } finally {
                saving(false);
              }
            }}
          >
            <input
              autoFocus
              aria-label="Version name"
              placeholder="Name this version"
              maxLength={100}
              value={name}
              onChange={(e) => change(e.target.value)}
            />
            <button type="submit" disabled={!name.trim() || pending || busy || (!!service && !live)}>
              Save version
            </button>
          </form>
          {pending && <small>Loading versions…</small>}
          {error && <p role="alert">{error}</p>}
          {items.map((item) => (
            <section key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <small>{new Date(item.time).toLocaleString()}</small>
              </div>
              <button disabled={busy} onClick={() => open(item, true)}>
                Preview
              </button>
              <button disabled={busy} onClick={() => open(item, false)}>
                Open copy
              </button>
            </section>
          ))}
        </>
      )}
    </dialog>
  );
}
