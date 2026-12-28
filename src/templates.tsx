import { X } from 'kubai-icons-react/line';
import { useLayoutEffect, useRef, useState } from 'react';
import { BoardViewer, shape, wire, projectScene, vector, type Shape, type DocumentData } from '@foldot/react';
import {
  ridgeClub,
  islandPass,
  railServices,
  signalFlow,
  reviewLoop,
  dispatch,
  routeMap,
  printDesk,
  sideA,
  seedSwap,
  pulp,
  nightFerry,
  observatory,
  variants,
  northline,
  printShop,
  tide,
  schedule,
  launchMap,
} from './gallery';
import { demo } from './demo';

function columns(retro: boolean): DocumentData {
  const shapes: Shape[] = [];
  const data = retro
    ? [
        ['Keep', 'What worked?', 'Small pull requests', 'Weekly user calls', '#dff5e5', '#a6e5c0'],
        ['Change', 'Where did we struggle?', 'Unclear handoffs', 'Long review queues', '#ffeddf', '#ffbf92'],
        ['Try', 'What should we test?', 'Pair on first drafts', 'Plan a demo day', '#e9e6ff', '#c8bcff'],
      ]
    : [
        ['Backlog', '02     /     NEXT', 'Map the first visit', 'Write test scenarios', '#eff1f5', '#ffffff'],
        [
          'In progress',
          '02     /     NOW',
          'Build the prototype',
          'Test mobile layout',
          '#e2efff',
          '#ffffff',
        ],
        ['Done', '02     /     SHIPPED', 'Interview readers', 'Agree on scope', '#dbf4ea', '#ffffff'],
      ];
  data.forEach(([title, subtitle, a, b, fill, card], i) => {
    const frame = shape('frame', i * 370, 0, {
      width: 344,
      height: 510,
      text: '0' + (i + 1),
      fill,
      radius: 18,
    });
    shapes.push(frame);
    const add = (item: Shape) => shapes.push({ ...item, parent: frame.id, z: shapes.length });
    add(shape('text', 24, 28, { text: title, size: 32, width: 296, height: 44, bold: true, align: 'left' }));
    add(
      shape('text', 24, 78, {
        text: subtitle,
        size: 16,
        width: 296,
        height: 26,
        align: 'left',
        ink: '#475469',
      }),
    );
    [a, b].forEach((text, n) => {
      add(
        shape(retro ? 'note' : 'rect', 24, 135 + n * 180, {
          width: 296,
          height: 154,
          size: 20,
          text,
          fill: card,
          radius: retro ? 2 : 12,
          angle: retro ? (n ? -0.03 : 0.025) : 0,
        }),
      );
    });
  });
  return { version: 1, title: retro ? 'Team retrospective' : 'Project board', shapes };
}
function flow(): DocumentData {
  const shapes: Shape[] = [];
  const step = (
    x: number,
    y: number,
    text: string,
    fill: string,
    kind: 'rect' | 'diamond' | 'ellipse' = 'rect',
  ) => {
    const item = shape(kind, x, y, {
      text,
      fill,
      width: 200,
      height: kind === 'diamond' ? 160 : 94,
      size: 18,
      bold: true,
      radius: 18,
    });
    shapes.push(item);
    return item;
  };
  const start = step(0, 180, 'New request', '#d8f2eb', 'ellipse');
  const review = step(306, 180, 'Review brief', '#e2edff');
  const gate = step(610, 147, 'Ready?', '#ffebaa', 'diamond');
  const ready = step(972, 34, 'Schedule work', '#c4efce');
  const revise = step(972, 330, 'Ask for details', '#ffdbcd');
  shapes.push(
    wire(start, review),
    wire(review, gate),
    { ...wire(gate, ready), text: 'Yes' },
    { ...wire(gate, revise), text: 'No' },
  );
  return { version: 1, title: 'Decision flow', shapes };
}
const templates = [
  {
    label: 'Side A records',
    description: 'Combine actions and conditions',
    build: sideA,
    category: 'Prototype',
  },
  {
    label: 'Seed swap',
    description: 'Recolor a pair of garden posters',
    build: seedSwap,
    category: 'Design',
  },
  {
    label: 'Pulp juice bar',
    description: 'Use variables and branch on a choice',
    build: pulp,
    category: 'Prototype',
  },
  {
    category: 'Prototype',
    label: 'Island pass',
    description: 'Update designed screens from workshop notes',
    build: islandPass,
  },
  {
    category: 'Prototype',
    label: 'Ridge Club',
    description: 'Turn notes into screens using a frame design',
    build: ridgeClub,
  },
  { label: 'Night ferry', description: 'Play and share two flows', build: nightFerry, category: 'Prototype' },
  {
    label: 'Solstice',
    category: 'Design',
    description: 'Compare day and night color modes',
    build: observatory,
  },
  { label: 'Little Kiln', description: 'Switch component variants', build: variants, category: 'Design' },
  { label: 'Northline', description: 'Scroll a walking guide', build: northline, category: 'Prototype' },
  {
    category: 'Workshop',
    label: 'Team retrospective',
    description: 'Keep, change and try',
    build: () => columns(true),
  },
  {
    category: 'Workshop',
    label: 'Project board',
    description: 'Plan the next release',
    build: () => columns(false),
  },
  {
    category: 'Diagram',
    label: 'Rail services',
    description: 'Mix start and end markers on each line',
    build: railServices,
  },
  {
    category: 'Diagram',
    label: 'Signal flow',
    description: 'Pin links anywhere along a shape',
    build: signalFlow,
  },
  {
    category: 'Diagram',
    label: 'Review loop',
    description: 'Drag from a shape and pin both ends',
    build: reviewLoop,
  },
  { category: 'Diagram', label: 'Dispatch', description: 'Route around moving objects', build: dispatch },
  {
    category: 'Diagram',
    label: 'Release routes',
    description: 'Route links through points and drag labels',
    build: routeMap,
  },
  {
    category: 'Diagram',
    label: 'Print desk',
    description: 'Bend curves and route two-way links',
    build: printDesk,
  },
  { category: 'Diagram', label: 'Decision flow', description: 'Map a branching process', build: flow },
  {
    category: 'Diagram',
    label: 'Launch mind map',
    description: 'Branch out from a product idea',
    build: launchMap,
  },
  {
    category: 'Prototype',
    label: 'Trip prototype',
    description: 'Connect and present three screens',
    build: demo,
  },
  {
    category: 'Prototype',
    label: 'Jetty print shop',
    description: 'Try nested prototype overlays',
    build: printShop,
  },
  {
    category: 'Design',
    label: 'Studio schedule',
    description: 'Resize a responsive auto layout',
    build: schedule,
  },
  {
    category: 'Prototype',
    label: 'Tide Cinema',
    description: 'Explore a Chinese film prototype',
    build: tide,
  },
];
export function Templates({
  create,
  shared,
  close,
  insert,
}: {
  shared: boolean;
  insert: (doc: DocumentData) => void;
  create: (doc: DocumentData) => void;
  close: () => void;
}) {
  const [query, search] = useState('');
  const [category, choose] = useState('All');
  const [preview, inspect] = useState<DocumentData>();
  const [here, setHere] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const restore = useRef<DocumentData | undefined>(undefined);
  const [cards] = useState(() =>
    templates.map((t) => {
      const doc = t.build();
      doc.shapes.forEach((item, z) => {
        item.z = z;
      });
      // A template can keep reusable designs on another page.
      const first = doc.pages?.[0]?.id ?? 'first';
      const { svg } = vector(projectScene(doc.shapes.filter((s) => (s.page ?? 'first') === first)));
      return { ...t, doc, src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
    }),
  );
  useLayoutEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const filtered = cards.filter(
    (card) =>
      (category === 'All' || card.category === category) &&
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((term) =>
          [card.label, card.description, card.doc.title].join(' ').toLowerCase().includes(term),
        ),
  );
  useLayoutEffect(() => {
    if (preview || !restore.current) return;
    const index = filtered.findIndex((card) => card.doc === restore.current);
    dialog.current?.querySelectorAll<HTMLButtonElement>('.template-preview')[index]?.focus();
    restore.current = undefined;
  }, [preview]);
  function useCard(doc: DocumentData) {
    close();
    if (here) insert(doc);
    else create(doc);
  }
  const destination = here ? (shared ? 'Insert into room' : 'Insert on this page') : 'Create board';
  return (
    <dialog
      className={preview ? 'version-preview' : 'templates'}
      aria-label="Templates"
      ref={dialog}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        if (preview) {
          e.preventDefault();
          inspect(undefined);
        } else close();
      }}
    >
      {preview ? (
        <>
          <header>
            <button autoFocus onClick={() => inspect(undefined)}>
              Back to templates
            </button>
            <strong>{preview.title}</strong>
            <button onClick={() => useCard(preview)}>{destination}</button>
          </header>
          {here && shared && (
            <div className="version-comparison">Everyone in this room will see the inserted objects.</div>
          )}
          <div className="version-canvas">
            <BoardViewer data={preview} />
          </div>
        </>
      ) : (
        <>
          <header>
            <h2>Start with a template</h2>
            <button aria-label="Close templates" onClick={close}>
              <X trigger="auto" size={16} />
            </button>
          </header>
          <div className="template-tools">
            <section role="group" aria-label="Template destination">
              <button aria-pressed={!here} onClick={() => setHere(false)}>
                New board
              </button>
              <button aria-pressed={here} onClick={() => setHere(true)}>
                Insert on this page
              </button>
            </section>
            <input
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Search templates"
              aria-label="Search templates"
            />
          </div>
          <nav className="template-filters" aria-label="Template categories">
            {['All', 'Design', 'Workshop', 'Diagram', 'Prototype'].map((name) => (
              <button key={name} aria-pressed={category === name} onClick={() => choose(name)}>
                {name}
              </button>
            ))}
          </nav>
          {here && shared && <p>Everyone in this room will see the inserted objects.</p>}
          {!filtered.length && (
            <p role="status">
              No matching templates.{' '}
              <button
                onClick={() => {
                  search('');
                  choose('All');
                }}
              >
                Clear search
              </button>
            </p>
          )}
          <div className="template-grid">
            {filtered.map(({ label, description, doc, src }) => (
              <article key={label}>
                <button className="template-open" onClick={() => useCard(doc)}>
                  <img src={src} alt="" />
                  <strong>{label}</strong>
                  <span>{description}</span>
                </button>
                <button
                  className="template-preview"
                  title={'Preview ' + label}
                  aria-label={'Preview ' + label}
                  onClick={() => {
                    restore.current = doc;
                    inspect(doc);
                  }}
                >
                  <svg
                    aria-hidden="true"
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M2 12 Q12 -3 22 12 Q12 27 2 12Z" />
                    <circle cx="12" cy="12" r="3.2" />
                  </svg>
                </button>
              </article>
            ))}
          </div>
        </>
      )}
    </dialog>
  );
}
