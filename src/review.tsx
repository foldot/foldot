import { useEffect, useState } from 'react';
import { watchBoard, BoardViewer, type DocumentData, type SyncStatus } from '@pinraft/react';
export function Review({ token }: { token: string }) {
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
  if (data) return <BoardViewer data={data} status={status} />;
  return (
    <div className="veil">
      <div className="dialog">
        <h2>{status === 'Unavailable' ? 'View link unavailable' : status}</h2>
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
export function ReviewLinks({ link }: { link: string }) {
  const [view, set] = useState('');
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
          <input readOnly value={view} aria-label="View link" onClick={(e) => e.currentTarget.select()} />
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(view);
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
