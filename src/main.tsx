import { Download, Share2, X } from 'kubai-icons-react/line';
import { upgradeWorkspace } from './upgrade';
import { importTable } from './spreadsheet';
import { Boards } from './boards';
import { Review, ReviewLinks } from './review';
import { Templates } from './templates';
import { pdfExport } from './pdf';
import { Versions } from './versions';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  type EditorHandle,
  FoldotTheme,
  useInterfaceTheme,
  type InterfaceTheme,
  type WorkspaceColor,
  type EditorContext,
  Presence,
  WorkshopTimer,
  Voting,
  Board,
  Foldot,
  connect,
  readBoardFile,
  download,
  type DocumentData,
  type Presentation,
  toGraph,
} from '@foldot/react';
import '@foldot/react/styles.css';
import './web.css';
import { demo } from './demo';
import { saveUpdates, openDB, persist, load, encode, decode, recent, type Entry } from './storage';

const themeKey = 'foldot:interface-theme';
function readTheme(): InterfaceTheme {
  try {
    const value = location.protocol !== 'file:' && localStorage.getItem(themeKey);
    if (value === 'dark' || value === 'light') return value;
  } catch {
    /* The system setting works without storage. */
  }
  return 'system';
}
const workspaceKey = 'foldot:workspace-color';
function readWorkspace(): WorkspaceColor {
  try {
    const value = location.protocol !== 'file:' && localStorage.getItem(workspaceKey);
    if (value === 'theme' || value === 'light' || value === 'dark') return value;
  } catch {
    // Offline files and storage-restricted hosts start with Auto.
  }
  return 'auto';
}
const densityKey = 'foldot:toolbar-density';
function readCompact() {
  try {
    return location.protocol !== 'file:' && localStorage.getItem(densityKey) === 'compact';
  } catch {
    return false;
  }
}
const workspace = document.querySelector('main')!;
workspace.setAttribute('data-foldot-workspace', '');
const root = createRoot(workspace);
const embedded = document.getElementById('board')!.textContent || '';
const template = '<!doctype html>' + document.documentElement.outerHTML;
const standalone = !!embedded || location.protocol === 'file:';
const route = standalone ? null : location.hash.match(/^#room=([a-f0-9]{48})(?:&object=([\w.-]{1,128}))?$/);
const room = route?.[1];
const target = route?.[2];
const id = standalone
  ? 'file'
  : room
    ? 'room:' + room
    : location.hash.match(/^#local=([a-f0-9-]{36})$/)?.[1] || 'welcome';
if (!standalone) window.addEventListener('hashchange', () => location.reload());

declare const __FOLDOT_PLAYER__: string;
function savePresentation({ data, initial, flowOnly, layerKeys }: Presentation) {
  const json = JSON.stringify({ graph: toGraph(data), initial, flowOnly, layerKeys }).replaceAll(
    '<',
    '\\u003c',
  );
  const html = __FOLDOT_PLAYER__.replace('__SLIDES__', () => json);
  download(new Blob([html], { type: 'text/html' }), 'Foldot-presentation.html');
}

function saveHTML(data: DocumentData) {
  const html = template.replace(
    /(<script type="application\/octet-stream" id="board">)[^<]*/,
    (_, start) => start + encode(data),
  );
  download(new Blob([html], { type: 'text/html' }), 'Foldot-editable.html');
}
function App({ original, db, revision }: { original: Board; db?: IDBDatabase; revision: number }) {
  const editor = useRef<EditorHandle | null>(null);
  const revealed = useRef(false);
  const [preference, setPreference] = useState(readTheme);
  const theme = useInterfaceTheme(preference);
  useLayoutEffect(() => {
    workspace.dataset.foldotTheme = theme;
  }, [theme]);
  function changeTheme(value: InterfaceTheme) {
    setPreference(value);
    try {
      if (location.protocol !== 'file:') localStorage.setItem(themeKey, value);
    } catch {
      /* Retain this tab's preference. */
    }
  }
  const [workspaceColor, setWorkspaceColor] = useState(readWorkspace);
  function changeWorkspace(value: WorkspaceColor) {
    setWorkspaceColor(value);
    try {
      if (location.protocol !== 'file:') localStorage.setItem(workspaceKey, value);
    } catch {
      // Keep the choice in this tab.
    }
  }
  const [compact, setCompact] = useState(readCompact);
  function changeDensity() {
    setCompact(!compact);
    try {
      if (location.protocol !== 'file:') localStorage.setItem(densityKey, compact ? 'standard' : 'compact');
    } catch {
      /* The current tab still works when storage is disabled. */
    }
    toggle(false);
  }
  useEffect(() => {
    function read(event: StorageEvent) {
      if (event.key === themeKey || event.key === null) setPreference(readTheme());
      if (event.key === workspaceKey || event.key === null) setWorkspaceColor(readWorkspace());
      if (event.key === densityKey || event.key === null) setCompact(readCompact());
    }
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, []);
  const brand = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [browse, showBoards] = useState(false);
  const [templates, showTemplates] = useState(false);
  const [versions, showVersions] = useState(false);
  const [votes] = useState(() => {
    if (!room) return;
    try {
      const key = 'foldot-participant';
      const id = sessionStorage.getItem(key) ?? crypto.randomUUID();
      sessionStorage.setItem(key, id);
      return new Voting(id);
    } catch {
      return new Voting();
    }
  });
  const [timer] = useState(() => new WorkshopTimer(!!room));
  const [presence] = useState(() => (room ? new Presence() : undefined));
  const [board, open] = useState(original),
    [menu, toggle] = useState(false),
    [link, share] = useState(''),
    [msg, notify] = useState(''),
    [status, state] = useState(room ? 'Connecting' : 'Local');
  useEffect(() => {
    if (!target || revealed.current || status !== 'Live') return;
    const frame = requestAnimationFrame(() => {
      if (!editor.current) return;
      revealed.current = true;
      if (!editor.current.reveal(target)) notify('This object is hidden or no longer exists.');
    });
    return () => cancelAnimationFrame(frame);
  }, [status]);
  const messageDialog = useRef<HTMLDialogElement>(null);
  const showingMessage = Boolean(link || msg);
  useLayoutEffect(() => {
    const dialog = messageDialog.current;
    if (!showingMessage || !dialog) return;
    const origin = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      const target =
        origin instanceof HTMLElement && origin !== document.body && origin.isConnected
          ? origin
          : brand.current;
      target?.focus({ preventScroll: true });
    };
  }, [showingMessage]);
  function dismissMessage() {
    share('');
    notify('');
  }
  const [generation, bump] = useState(0);
  const [list, update] = useState<Entry[]>([]);
  useEffect(() => {
    if (menu) menuRef.current?.querySelector('button')?.focus({ preventScroll: true });
    if (menu && db) recent(db).then(update);
  }, [menu, db]);
  const [saved, save] = useState(standalone ? 'File' : db ? 'Saved' : 'In memory');
  const file = useRef<HTMLInputElement>(null);
  const tableFile = useRef<HTMLInputElement>(null);
  function saveCopy() {
    saveHTML(board.get());
    if (standalone) save('Copy requested');
  }
  useEffect(() => {
    if (!standalone) return;
    save('File');
    return board.subscribe(() => save('Unsaved edits'));
  }, [board]);
  useEffect(() => {
    if (saved !== 'Unsaved edits') return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saved]);
  const inserting = useRef(false);
  const retry = useRef<() => void>(() => {});
  useEffect(() => {
    if (!db) return;
    const session = saveUpdates(db, id, board, revision, save);
    retry.current = session.retry;
    return session.stop;
  }, [board, db, revision]);
  useEffect(() => {
    if (!room) return;
    const url = new URL('/sync', location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return connect(board, url.href, room, state, { presence, timer, votes });
  }, [board]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (!board.isReady()) return;
      if (e.isComposing) return;
      if (e.key === 'Escape') toggle(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        (document.activeElement as HTMLElement)?.blur();
        saveCopy();
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [board]);
  async function create(data?: DocumentData) {
    toggle(false);
    try {
      const next = new Board(data);
      if (!db) {
        if (room) {
          notify('Local storage is unavailable. Open the document in a local tab.');
          return;
        }
        if (!window.confirm('Replace this board? Save a copy first to keep your current work.')) {
          next.destroy();
          return;
        }
        open(next);
        bump((n) => n + 1);
        return;
      }
      const key = crypto.randomUUID();
      try {
        await persist(db, key, next);
      } finally {
        next.destroy();
      }
      location.hash = 'local=' + key;
    } catch {
      notify('Unable to open the board. Check its format and available storage.');
    }
  }
  async function shareCopy() {
    try {
      if (room) {
        share(location.origin + location.pathname + '#room=' + room);
        return;
      }
      const copy = new Board(board.graph());
      const body = new Blob([copy.snapshot() as Uint8Array<ArrayBuffer>]);
      copy.destroy();
      const response = await fetch('/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body,
      });
      if (!response.ok) throw Error();
      const { room: key } = await response.json();
      share(location.origin + location.pathname + '#room=' + key);
    } catch {
      notify('Sharing needs the sync server and a board under 16 MiB. Local editing is still available.');
    }
  }
  if (!board.isReady() && ['Offline', 'Unavailable'].includes(status))
    return (
      <div className="veil">
        <div className="dialog">
          <h2 role="alert">Cannot open this room</h2>
          <p>
            {status === 'Offline'
              ? 'Reconnecting to the sync server…'
              : 'Check the link and the server address.'}
          </p>
          <a href="/">Open the local canvas</a>
        </div>
      </div>
    );
  return (
    <FoldotTheme.Provider value={theme}>
      <Foldot
        density={compact ? 'compact' : 'standard'}
        workspaceColor={workspaceColor}
        onWorkspaceColorChange={changeWorkspace}
        key={id + generation}
        board={board}
        editorRef={editor}
        maxImportSnapshotBytes={room ? 16 * 1024 * 1024 - 4096 : undefined}
        commands={[
          { id: 'board.templates', label: 'Templates', paletteOnly: true, run: () => showTemplates(true) },
          {
            id: 'board.open',
            label: 'Open .foldot',
            paletteOnly: true,
            run: () => {
              inserting.current = false;
              file.current?.click();
            },
          },
          {
            id: 'board.insert',
            label: 'Insert .foldot',
            paletteOnly: true,
            run: () => {
              inserting.current = true;
              file.current?.click();
            },
          },
          {
            id: 'board.csv',
            label: 'Insert CSV or TSV',
            paletteOnly: true,
            run: () => tableFile.current?.click(),
          },
          { id: 'board.save', label: 'Save editable HTML', paletteOnly: true, run: saveCopy },
          {
            id: 'board.new',
            label: 'New board',
            paletteOnly: true,
            run: () => {
              void create();
            },
          },
          ...(['system', 'light', 'dark'] as const).map((value) => ({
            id: 'board.theme.' + value,
            label: 'Theme · ' + value[0].toUpperCase() + value.slice(1),
            paletteOnly: true,
            run: () => changeTheme(value),
          })),
          { id: 'board.density', label: 'Compact toolbars', paletteOnly: true, run: changeDensity },
          ...(db
            ? [
                { id: 'board.list', label: 'My boards', paletteOnly: true, run: () => showBoards(true) },
                {
                  id: 'board.versions',
                  label: 'Version history',
                  paletteOnly: true,
                  run: () => showVersions(true),
                },
              ]
            : []),
          ...(!standalone ? [{ id: 'board.share', label: 'Share', paletteOnly: true, run: shareCopy }] : []),
          ...(room
            ? [
                {
                  id: 'share.selection',
                  label: 'Link to selection',
                  contextMenu: true,
                  enabled: (ctx: EditorContext) => ctx.selection.length === 1,
                  run: (ctx: EditorContext) =>
                    share(
                      location.origin +
                        location.pathname +
                        '#room=' +
                        room +
                        '&object=' +
                        ctx.selection[0].id,
                    ),
                },
              ]
            : []),
        ]}
        presence={presence}
        workshop={timer}
        votes={votes}
        exporters={[pdfExport]}
        importers={{ csv: importTable, tsv: importTable }}
        onExportHTML={saveCopy}
        onExportPresentation={savePresentation}
        start={
          <button
            className="brand"
            title="Foldot board menu"
            ref={brand}
            aria-label="Foldot board menu"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            <img src={document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href} alt="" />
            <strong>Foldot</strong>
            <small aria-hidden="true">⌄</small>
          </button>
        }
        end={
          <>
            <span
              className="status"
              role="status"
              data-sync={room ? status : undefined}
              data-state={saved === 'Save failed' ? 'error' : room && status !== 'Live' ? 'pending' : 'ready'}
              title={room ? status : saved}
            >
              {saved === 'Save failed' ? saved : room ? status : saved}
            </span>
            {standalone && (
              <button
                className="share"
                aria-label="Save a copy"
                title="Download an editable HTML copy (Ctrl/⌘ S)"
                onClick={saveCopy}
              >
                <Download trigger="auto" size={18} strokeWidth={1.75} />
                <b>Save a copy</b>
              </button>
            )}
            {!standalone && board.isReady() && (
              <button
                aria-label={room ? 'Share' : 'Share a copy'}
                title={room ? 'Share this room' : 'Share a copy · Your local board stays separate'}
                className="share"
                onClick={shareCopy}
              >
                <Share2 trigger="auto" size={18} strokeWidth={1.75} />
                <b>{room ? 'Share' : 'Share a copy'}</b>
              </button>
            )}
          </>
        }
      />
      {versions && db && (
        <Versions
          insert={(data) => editor.current?.insertDocument(data)}
          room={room}
          live={status === 'Live'}
          boardId={id}
          db={db}
          board={board}
          close={() => showVersions(false)}
          restore={create}
        />
      )}
      {saved === 'Save failed' && (
        <div className="save-warning" role="alert">
          This device could not save the latest changes.{' '}
          <button onClick={() => retry.current()}>Retry save</button>
          <button onClick={() => saveHTML(board.get())}>Download a copy</button>
        </div>
      )}
      {room && ['Offline', 'Unavailable'].includes(status) && (
        <div className="sync-warning" role="alert">
          {status === 'Offline'
            ? 'Disconnected. Reconnecting…'
            : 'Sync unavailable. Export a copy before leaving.'}
          <span>{db ? (saved === 'Saved' ? 'Saved on this device' : saved) : 'In memory only'}</span>
        </div>
      )}
      {browse && db && (
        <Boards
          db={db}
          shared={!!room}
          insert={(data) => editor.current?.insertDocument(data)}
          duplicate={(data) => create({ ...data, title: data.title + ' · Copy' })}
          close={() => showBoards(false)}
          create={() => {
            showBoards(false);
            create();
          }}
        />
      )}
      {templates && (
        <Templates
          shared={!!room}
          insert={(data) => editor.current?.insertDocument(data)}
          create={create}
          close={() => showTemplates(false)}
        />
      )}
      {menu && (
        <>
          <div className="dismiss" onClick={() => toggle(false)} />
          <div
            className="app-menu"
            ref={menuRef}
            role="group"
            aria-label="Board commands"
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Escape') {
                e.preventDefault();
                toggle(false);
                brand.current?.focus({ preventScroll: true });
                return;
              }
              if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Tab'].includes(e.key)) return;
              const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
              const index = items.indexOf(e.target as HTMLButtonElement);
              const next =
                e.key === 'Home'
                  ? 0
                  : e.key === 'End'
                    ? items.length - 1
                    : (index +
                        (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1) +
                        items.length) %
                      items.length;
              e.preventDefault();
              items[next]?.focus();
            }}
          >
            <button onClick={() => create()}>New board</button>
            {db && (
              <button
                onClick={() => {
                  toggle(false);
                  showBoards(true);
                }}
              >
                My boards
              </button>
            )}
            <button
              onClick={() => {
                inserting.current = false;
                file.current?.click();
              }}
            >
              Open .foldot
            </button>
            <button
              onClick={() => {
                inserting.current = true;
                file.current?.click();
              }}
            >
              Insert .foldot
            </button>
            <button onClick={() => tableFile.current?.click()} title="First row contains column names">
              Insert CSV or TSV
            </button>
            {db && board.isReady() && (
              <>
                <button onClick={() => create({ ...board.get(), title: board.get().title + ' · Copy' })}>
                  Duplicate board
                </button>
                <button
                  onClick={() => {
                    toggle(false);
                    showVersions(true);
                  }}
                >
                  Version history
                </button>
              </>
            )}
            <button
              onClick={() => {
                toggle(false);
                showTemplates(true);
              }}
            >
              Templates
            </button>
            <div className="theme-choices" role="group" aria-label="Interface theme">
              {(['system', 'light', 'dark'] as const).map((mode) => (
                <button
                  type="button"
                  key={mode}
                  aria-pressed={preference === mode}
                  onClick={() => changeTheme(mode)}
                >
                  {mode[0].toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>
            <button type="button" className="density-toggle" aria-pressed={compact} onClick={changeDensity}>
              Compact toolbars <span aria-hidden="true" />
            </button>
            {list.length > 0 && (
              <>
                <small>On this device</small>
                {list
                  .filter((e) => !e.archived)
                  .slice(0, 6)
                  .map((entry) => (
                    <button
                      key={entry.key}
                      onClick={() => {
                        toggle(false);
                        location.hash = entry.key === 'welcome' ? '' : 'local=' + entry.key;
                      }}
                    >
                      {entry.title}
                    </button>
                  ))}
              </>
            )}
            <button
              onClick={() => {
                toggle(false);
                notify(
                  'Drag objects to move them. Double-click to edit. Hold Shift to select more. Press 1 to fit, or hold Space and drag to pan. Link a button to a frame, then press Present.',
                );
              }}
            >
              Quick guide
            </button>
          </div>
        </>
      )}
      <input
        ref={tableFile}
        hidden
        type="file"
        accept=".csv,.tsv"
        onChange={async (e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (!f) return;
          toggle(false);
          await editor.current?.insertFile(f);
        }}
      />
      <input
        ref={file}
        type="file"
        accept=".foldot,application/json"
        hidden
        onChange={async (e) => {
          const input = e.target,
            f = input.files?.[0];
          if (!f) return;
          if (inserting.current) {
            inserting.current = false;
            toggle(false);
            input.value = '';
            await editor.current?.insertFile(f);
            return;
          }
          try {
            if (f.size > 32 * 1024 * 1024) throw Error();
            await create(await readBoardFile(f));
          } catch {
            notify('Choose a valid .foldot file under 32 MiB.');
          } finally {
            input.value = '';
          }
        }}
      />
      {showingMessage && (
        <dialog
          ref={messageDialog}
          className="veil"
          aria-labelledby="message-title"
          onCancel={(e) => {
            e.preventDefault();
            dismissMessage();
          }}
          onClick={dismissMessage}
        >
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h2 id="message-title">{link ? 'Share a board' : 'Foldot'}</h2>
            {link ? (
              <>
                <p>
                  {room
                    ? 'Changes to this room sync live.'
                    : 'A shared copy was created. Your local board stays separate.'}
                </p>
                <ReviewLinks key={link} link={link} board={board} />
                <strong>Can edit</strong>
                <p>
                  Anyone with this link can edit {room ? 'this board' : 'the shared copy'}.
                  {link.includes('&object=')
                    ? ' This link opens at the selected object and grants editing access to the entire board.'
                    : ''}
                </p>
                <input
                  readOnly
                  value={link}
                  aria-label="Edit link"
                  onClick={(e) => e.currentTarget.select()}
                />
                <div>
                  <button
                    onClick={async (e) => {
                      const el = e.currentTarget;
                      try {
                        await navigator.clipboard.writeText(link);
                        el.textContent = 'Copied';
                      } catch {
                        el.textContent = 'Select the link to copy';
                      }
                    }}
                  >
                    Copy edit link
                  </button>
                  {!room && <a href={link}>Open shared copy</a>}
                </div>
              </>
            ) : (
              <p role="alert">{msg}</p>
            )}
            <button className="close" aria-label="Close" title="Close (Esc)" onClick={dismissMessage}>
              <X trigger="auto" size={16} />
            </button>
          </div>
        </dialog>
      )}
    </FoldotTheme.Provider>
  );
}
function WorkspaceView({ token, initialFlow }: { token: string; initialFlow?: string }) {
  const theme = useInterfaceTheme(readTheme());
  useLayoutEffect(() => {
    workspace.dataset.foldotTheme = theme;
  }, [theme]);
  return (
    <FoldotTheme.Provider value={theme}>
      <Review token={token} initialFlow={initialFlow} />
    </FoldotTheme.Provider>
  );
}
async function boot() {
  workspace.dataset.foldotTheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const view = !standalone && location.hash.match(/^#view=([a-f0-9]{48})(?:&flow=([\w.-]{1,128}))?$/);
  if (view) {
    root.render(<WorkspaceView token={view[1]} initialFlow={view[2]} />);
    return;
  }
  const db = standalone ? undefined : await openDB().catch(() => undefined);
  if (db) await upgradeWorkspace(db);
  let board: Board;
  const loaded = db ? await load(db, id) : undefined;
  const bytes = loaded?.bytes;
  let revision = loaded?.revision ?? 0;
  if (bytes) board = new Board(bytes);
  else if (room) {
    // An uninitialized replica must not write its own title over an existing room.
    board = Board.replica();
  } else board = new Board(embedded ? decode(embedded) : demo());
  if (db && !bytes && !room) {
    try {
      revision = await persist(db, id, board);
    } catch (error) {
      const existing = await load(db, id);
      if (!existing.bytes) throw error;
      board.destroy();
      board = new Board(existing.bytes);
      revision = existing.revision;
    }
  }
  root.render(<App original={board} db={db} revision={revision} />);
}
boot().catch(() => root.render(<p>Could not load this board. Your stored copy was left untouched.</p>));
