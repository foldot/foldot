import { useLayoutEffect, useRef, useState } from 'react';
import {
  shape,
  wire,
  projectScene,
  vector,
  canvasOverviewBounds,
  pasteFragment,
  type EditorHandle,
  type Shape,
  type DocumentData,
} from '@pinraft/react';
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
    { ...wire(gate, ready, 'elbow'), text: 'Yes' },
    { ...wire(gate, revise, 'elbow'), text: 'No' },
  );
  return { version: 1, title: 'Decision flow', shapes };
}
const templates = [
  { label: 'Team retrospective', description: 'Keep, change and try', build: () => columns(true) },
  { label: 'Project board', description: 'Plan the next release', build: () => columns(false) },
  { label: 'Decision flow', description: 'Map a branching process', build: flow },
  { label: 'Trip prototype', description: 'Connect and present three screens', build: demo },
];
export function insertTemplate(editor: EditorHandle, doc: DocumentData) {
  const { viewport, center, page } = editor;
  const objects = projectScene(
    editor.board
      .get()
      .shapes.filter((s) => (s.page ?? 'first') === page && s.kind !== 'wire' && s.kind !== 'comment'),
  );
  const bounds = canvasOverviewBounds(projectScene(doc.shapes.filter((s) => s.kind !== 'wire')));
  const location = { ...center };
  // Keep the current view's center when clear. Otherwise move right beyond existing content.
  if (
    objects.some((s) => {
      const b = canvasOverviewBounds([s]);
      return (
        b.x < location.x + bounds.width / 2 + 48 &&
        b.x + b.width > location.x - bounds.width / 2 - 48 &&
        b.y < location.y + bounds.height / 2 + 48 &&
        b.y + b.height > location.y - bounds.height / 2 - 48
      );
    })
  ) {
    const used = canvasOverviewBounds(objects);
    location.x = used.x + used.width + 80 + bounds.width / 2;
  }
  const items = pasteFragment(doc, location);
  editor.insert(items);
  editor.setViewport(
    location,
    Math.max(
      0.01,
      Math.min(1, (viewport.width - 120) / bounds.width, (viewport.height - 160) / bounds.height),
    ),
  );
}
export function Templates({
  create,
  close,
  insert,
}: {
  insert: (doc: DocumentData) => void;
  create: (doc: DocumentData) => void;
  close: () => void;
}) {
  const [here, setHere] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [cards] = useState(() =>
    templates.map((t) => {
      const doc = t.build();
      doc.shapes.forEach((item, z) => {
        item.z = z;
      });
      const { svg } = vector(projectScene(doc.shapes));
      return { ...t, doc, src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
    }),
  );
  useLayoutEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog className="templates" aria-label="Templates" ref={dialog} onCancel={close}>
      <header>
        <h2>Start with a template</h2>
        <button aria-label="Close templates" onClick={close}>
          ×
        </button>
      </header>
      <section role="group" aria-label="Template destination">
        <button aria-pressed={!here} onClick={() => setHere(false)}>
          New board
        </button>
        <button aria-pressed={here} onClick={() => setHere(true)}>
          Insert on this page
        </button>
      </section>
      <div>
        {cards.map(({ label, description, doc, src }) => (
          <button
            key={label}
            onClick={() => {
              close();
              if (here) insert(doc);
              else create(doc);
            }}
          >
            <img src={src} alt="" />
            <strong>{label}</strong>
            <span>{description}</span>
          </button>
        ))}
      </div>
    </dialog>
  );
}
