import { useEffect, useRef, useState } from 'react';
import type { Board, DocumentData } from '@pinraft/react';
import { checkpoints, readCheckpoint, writeCheckpoint, type Version } from './storage';
export function Versions({
  db,
  board,
  boardId,
  close,
  restore,
}: {
  db: IDBDatabase;
  board: Board;
  boardId: string;
  close: () => void;
  restore: (doc: DocumentData) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, list] = useState<Version[]>([]);
  const [name, change] = useState('');
  const [busy, saving] = useState(false);
  const [error, report] = useState('');
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    checkpoints(db, boardId)
      .then(list)
      .catch(() => report('Unable to read versions.'));
    return () => d.close();
  }, [db, boardId]);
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
      <p>Saved on this device. Opening a version creates a new board and keeps the original.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !name.trim()) return;
          saving(true);
          report('');
          try {
            await writeCheckpoint(db, boardId, board, name.trim());
            list(await checkpoints(db, boardId));
            change('');
          } catch {
            report('Could not save. Check device storage.');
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
        <button type="submit" disabled={!name.trim() || busy}>
          Save version
        </button>
      </form>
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
                const doc = await readCheckpoint(db, boardId, item.id);
                close();
                restore({ ...doc, title: doc.title + ' · ' + item.name });
              } catch {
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
