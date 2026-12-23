import { fromGraph, layoutTopics, shape, topic, type DocumentData, type Shape } from '@foldot/react';
import ridgeBoard from '../examples/ridge-club.foldot';
import islandBoard from '../examples/island-pass.foldot';
import railBoard from '../examples/rail-services.foldot';
import signalBoard from '../examples/signal-flow.foldot';
import reviewBoard from '../examples/review-loop.foldot';
import dispatchBoard from '../examples/dispatch.foldot';
import routeBoard from '../examples/route-map.foldot';
import deskBoard from '../examples/print-desk.foldot';
import recordBoard from '../examples/side-a.foldot';
import posterBoard from '../examples/seed-swap.foldot';
import pulpBoard from '../examples/pulp.foldot';
import ferry from '../examples/night-ferry.foldot';
import skies from '../examples/observatory.foldot';
import clay from '../examples/ceramics.foldot';
import route from '../examples/weekend-guide.foldot';
import jetty from '../examples/print-shop.foldot';
import cinema from '../examples/tide.foldot';

export const ridgeClub = () => fromGraph(ridgeBoard);
export const islandPass = () => fromGraph(islandBoard);
export const railServices = () => fromGraph(railBoard);
export const signalFlow = () => fromGraph(signalBoard);
export const reviewLoop = () => fromGraph(reviewBoard);
export const dispatch = () => fromGraph(dispatchBoard);
export const routeMap = () => fromGraph(routeBoard);
export const printDesk = () => fromGraph(deskBoard);
export const sideA = () => fromGraph(recordBoard);
export const seedSwap = () => fromGraph(posterBoard);
export const pulp = () => fromGraph(pulpBoard);
export const nightFerry = () => fromGraph(ferry);
export const observatory = () => fromGraph(skies);
export const variants = () => fromGraph(clay);
export const northline = () => fromGraph(route);
export const printShop = () => fromGraph(jetty);
export const tide = () => fromGraph(cinema);

export function launchMap(): DocumentData {
  const root = topic(0, 200, 'Product launch');
  const items = [root];
  for (const [name, color, one, two] of [
    ['Research', '#fce4bc', 'Talk to users', 'Test the pitch'],
    ['Product', '#c8e4ff', 'Build a demo', 'Check accessibility'],
    ['Community', '#ecdafa', 'Write a guide', 'Collect feedback'],
  ]) {
    const branch = { ...topic(0, 0, name, root), fill: color };
    items.push(branch, ...[one, two].map((text) => ({ ...topic(0, 0, text, branch), fill: '#f2f5f8' })));
  }
  return { version: 1, title: 'Product launch', shapes: layoutTopics(items, root.id) };
}

export function schedule(): DocumentData {
  const rail = shape('frame', 0, 0, {
    text: 'Studio sessions',
    layout: 'vertical',
    padding: 24,
    gap: 14,
    width: 640,
    sizingY: 'hug',
    fill: '#142443',
  });
  const shapes: Shape[] = [rail];
  function label(parent: Shape, text: string, size: number, ink: string, options: Partial<Shape> = {}) {
    shapes.push(
      shape('text', 0, 0, {
        parent: parent.id,
        text,
        ink,
        size,
        height: size * 1.6,
        sizingX: 'fill',
        align: 'left',
        ...options,
      }),
    );
  }
  label(rail, 'FIELDWORK    /    SATURDAY', 14, '#a5dcd6', { letterSpacing: 0.12, bold: true });
  label(rail, 'Open studio', 40, '#ffffff', { font: 'Georgia' });
  for (const [hour, title, location, color] of [
    ['10:00', 'Risograph printing', 'Room A', '#ffc596'],
    ['13:30', 'Bookbinding', 'Room B', '#d2d1ff'],
    ['16:00', 'Portfolio review', 'Room C', '#9fe0ce'],
  ]) {
    const row = shape('frame', 0, 0, {
      parent: rail.id,
      text: '',
      name: title,
      layout: 'horizontal',
      padding: 16,
      gap: 12,
      sizingX: 'fill',
      sizingY: 'hug',
      crossAlign: 'center',
      fill: '#ffffff',
      radius: 14,
    });
    shapes.push(
      row,
      shape('rect', 0, 0, {
        parent: row.id,
        text: hour,
        fill: color,
        width: 86,
        height: 52,
        radius: 10,
        bold: true,
      }),
    );
    label(row, title, 20, '#142443', { height: 60, bold: true });
    label(row, location, 15, '#475469', { width: 76, sizingX: 'fixed', align: 'right' });
  }
  return { version: 1, title: 'Open studio schedule', shapes };
}
