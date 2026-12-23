import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  watchBoard,
  BoardViewer,
  firstSheet,
  type Board,
  type DocumentData,
  type SyncStatus,
} from '@foldot/react';
export function Review({ token, initialFlow }: { token: string; initialFlow?: string }) {
  const [data, receive] = useState<DocumentData>();
  const [status, update] = useState<SyncStatus>('Connecting');
  useEffect(() => {
    const url = new URL('/sync', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return watchBoard(url.href, token, receive, (s) => {
      if (s === 'Unavailable') receive(undefined);
      update(s);
    });
  }, [token]);
  if (data) return <BoardViewer data={data} status={status} initialFlow={initialFlow} />;
  return (
    <div className="veil">
      <div className="dialog">
        <h2 role={status === 'Unavailable' ? 'alert' : 'status'}>
          {status === 'Unavailable' ? 'View link unavailable' : status}
        </h2>
        <p>
          {status === 'Unavailable'
            ? 'This link was revoked or is no longer valid.'
            : 'Opening shared preview…'}
        </p>
        <a href="/">Open local canvas</a>
      </div>
    </div>
  );
}
export function ReviewLinks({ link, board }: { link: string; board: Board }) {
  const data = useSyncExternalStore(board.subscribe, board.get);
  const flows = data.shapes.filter((s) => s.kind === 'frame' && !s.parent && !s.hidden && s.flowName);
  const [start, choose] = useState('');
  const missing = !!start && !flows.some((f) => f.id === start);
  const [view, set] = useState('');
  const url = missing ? '' : start ? view + '&flow=' + start : view;
  const [busy, wait] = useState(false);
  const [message, notify] = useState('');
  async function manage(action: 'enable' | 'revoke') {
    wait(true);
    notify('');
    try {
      const room = new URLSearchParams(new URL(link).hash.slice(1)).get('room');
      const response = await fetch('/views', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room, action }),
      });
      if (!response.ok) throw Error();
      if (action === 'enable')
        set(location.origin + location.pathname + '#view=' + (await response.json()).view);
      else {
        set('');
        notify('View link revoked');
      }
    } catch {
      notify('Unable to change the view link. Check your server version.');
    } finally {
      wait(false);
    }
  }
  return (
    <section className="review-options">
      <strong>View only</strong>
      <p>
        Visible pages update live. Original image pixels are included. Hidden layers, comments and history are
        omitted.
      </p>
      {view ? (
        <>
          {(flows.length > 0 || missing) && (
            <>
              <label>
                Open view at
                <select
                  aria-label="Open view at"
                  value={start}
                  onChange={(event) => {
                    choose(event.target.value);
                    notify('');
                  }}
                >
                  <option value="">Board overview</option>
                  {missing && (
                    <option value={start} disabled>
                      Flow unavailable
                    </option>
                  )}
                  {flows.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.flowName} ·{' '}
                      {data.pages?.find((page) => page.id === (f.page ?? firstSheet.id))?.name ??
                        firstSheet.name}{' '}
                      · {f.text}
                    </option>
                  ))}
                </select>
              </label>
              {start && (
                <p>
                  {missing
                    ? 'Choose another flow or the overview.'
                    : 'Viewers can exit the flow and see every visible page. For just this flow, export Presentation HTML.'}
                </p>
              )}
            </>
          )}
          <input readOnly value={url} aria-label="View link" onClick={(e) => e.currentTarget.select()} />
          <button
            disabled={missing}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                notify('View link copied');
              } catch {
                notify('Select the view link to copy it.');
              }
            }}
          >
            Copy view link
          </button>
          <button disabled={busy} onClick={() => manage('revoke')}>
            Revoke view link
          </button>
        </>
      ) : (
        <button disabled={busy} onClick={() => manage('enable')}>
          Get view link
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
