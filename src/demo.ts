import { shape, type Shape, type DocumentData } from '@pinraft/react';

// Original, deterministic artwork. Every image travels with the document.
function landscape(variant: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 600;
  const c = canvas.getContext('2d')!;
  c.scale(2, 2);
  let seed = 5 + variant;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  function poly(color: string, ...points: number[]) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.fillStyle = color;
    c.closePath();
    c.fill();
  }
  const colors = [
    ['#ffdbc1', '#ff9465', '#cf7866', '#945b65', '#583f53', '#283741'],
    ['#c3e4ed', '#fff6c4', '#80b9be', '#468c98', '#236071', '#153d47'],
    ['#ffce99', '#ff7846', '#ed925e', '#be6952', '#815354', '#3e3a45'],
  ][variant];
  c.fillStyle = colors[0];
  c.fillRect(0, 0, 480, 300);
  c.fillStyle = colors[1];
  c.beginPath();
  c.arc(variant === 1 ? 150 : 330, 90, 54, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 5; i++) {
    const x = random() * 420,
      y = 20 + random() * 84;
    poly('#fffcdfaa', x, y, x + 12, y - 2, x + 18, y - 5, x + 40, y - 5, x + 46, y - 2, x + 72, y);
  }
  poly(colors[2], 0, 132, 90, 88, 162, 122, 216, 104, 235, 118, 323, 82, 407, 125, 480, 92, 480, 300, 0, 300);
  const x = variant === 1 ? 315 : 182;
  poly(
    colors[3],
    0,
    178,
    x - 82,
    115,
    x - 66,
    118,
    x,
    46,
    x + 18,
    66,
    x + 28,
    64,
    x + 102,
    145,
    480,
    177,
    480,
    300,
    0,
    300,
  );
  poly(colors[4], x, 46, x + 18, 66, x + 28, 64, x + 102, 145, 411, 173, 255, 177, x + 9, 124, x + 18, 107);
  poly(
    '#fff4d7',
    x - 57,
    109,
    x,
    46,
    x + 18,
    66,
    x + 28,
    64,
    x + 61,
    102,
    x + 21,
    83,
    x + 29,
    103,
    x + 4,
    79,
    x - 16,
    106,
    x - 14,
    84,
  );
  poly(colors[4], 0, 102, 84, 150, 155, 159, 260, 197, 362, 157, 480, 117, 480, 300, 0, 300);
  poly(colors[0], 0, 201, 480, 201, 480, 300, 0, 300);
  for (let i = 0; i < 80; i++) {
    c.fillStyle = i % 3 ? colors[2] + '66' : '#ffffff77';
    c.fillRect(random() * 480, 201 + random() * 93, random() * 60, 1 + random() * 2);
  }
  for (const flip of [false, true]) {
    c.save();
    if (flip) {
      c.translate(480, 0);
      c.scale(-1, 1);
    }
    const reach = flip ? 248 : 182;
    poly(colors[5], 0, 143, reach, 240, reach - 88, 255, reach + 48, 300, 0, 300);
    for (let i = 0; i < 70; i++) {
      const x = random() * reach,
        y = 155 + (x / reach) * 89 + random() * 16,
        h = (1 - x / reach) * (25 + random() * 95) + 8;
      for (let j = 0; j < 3; j++) {
        const a = h * (0.1 + j * 0.035);
        poly(
          colors[5],
          x,
          y - h + j * h * 0.23,
          x - a,
          y - h * 0.51 + j * h * 0.23,
          x + a,
          y - h * 0.51 + j * h * 0.23,
        );
      }
    }
    c.restore();
  }
  for (let i = 0; i < 8000; i++) {
    c.fillStyle = i % 2 ? '#ffffff13' : '#1b243611';
    c.fillRect(random() * 480, random() * 300, 1, 1);
  }
  return canvas.toDataURL('image/jpeg', 0.9);
}
export function demo(): DocumentData {
  const shapes: Shape[] = [];
  const labels = ['01    Discover', '02    Itinerary', '03    Trail pass'];
  const titles = ['Lake Solana', 'A day in the Alps', 'You’re all set!'];
  const tags = ['ALPINE CLUB    /    TRIPS', 'TRAIL GUIDE    /    01', 'BOOKING    /    CONFIRMED'];
  const captions = [
    'A guided walk through pine forests\nto the edge of a glacial lake.',
    '09:00    Meet at the trailhead\n12:30    Lakeside picnic',
    'Saturday, June 12    ·    09:00\nOne hiker    /    Pass 0048',
  ];
  const details = [
    '8.2 km     ·     5 hours     ·     Easy',
    'Bring water and hiking shoes',
    'Lake Solana     /     Alpine Club',
  ];
  const ctas = ['Plan a visit   →', 'Reserve a place   →', 'Back to trips   ↗'];
  const frames = labels.map((text, i) => shape('frame', i * 416, 0, { text, width: 320, height: 494 }));
  frames.forEach((f, i) => {
    shapes.push(f);
    const add = (
      kind: Shape['kind'],
      y: number,
      height: number,
      text: string,
      size: number,
      options: Partial<Shape> = {},
    ) =>
      shapes.push(
        shape(kind, 20, y, { parent: f.id, width: 280, height, size, text, ink: '#1a333b', ...options }),
      );
    add('image', 18, 175, '', 16, { source: landscape(i) });
    add('text', 213, 20, tags[i], 11, { ink: '#687480' });
    add('text', 239, 42, titles[i], 30);
    add('text', 294, 48, captions[i], 16, { ink: '#53626a' });
    add('rect', 363, 30, details[i], 13, { fill: ['#fff1e0', '#e3f3f1', '#fff2dd'][i] });
    add('button', 421, 52, ctas[i], 16, {
      style: 'primary',
      fill: '#193e43',
      ink: '#ffffff',
      to: frames[(i + 1) % 3].id,
    });
  });
  shapes.forEach((s, i) => (s.z = i));
  return { version: 1, title: 'Alpine Club · Trip flow', shapes };
}
