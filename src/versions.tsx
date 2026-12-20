import { useMemo, useEffect, useRef, useState } from 'react';
import { sharedVersions, type Board, type DocumentData } from '@pinraft/react';
import { checkpoints, readCheckpoint, writeCheckpoint, type Version } from './storage';
export function Versions({
  db,
  board,
  boardId,
  room,
  live,
  close,
  restore,
}: {
  db: IDBDatabase;
  board: Board;
  boardId: string;
  room?: string | null;
  live: boolean;
  close: () => void;
  restore: (doc: DocumentData) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shared, chooseShared] = useState(false);
  const service = useMemo(
    () => (room && shared ? sharedVersions('/versions', room) : undefined),
    [room, shared],
  );
  const [items, list] = useState<Version[]>([]);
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
  return (
    <dialog
      ref={dialog}
      className="versions"
      aria-label="Version history"
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <strong>Version history</strong>
        <button onClick={close} aria-label="Close history">
          ×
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
          <button
            disabled={busy}
            onClick={async () => {
              try {
                saving(true);
                const doc = service
                  ? await service.read(item.id)
                  : await readCheckpoint(db, boardId, item.id);
                close();
                restore({ ...doc, title: doc.title + ' · ' + item.name });
              } catch {
                saving(false);
                report('Could not read this version.');
              }
            }}
          >
            Open copy
          </button>
        </section>
      ))}
    </dialog>
  );
}
