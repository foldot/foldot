import { PDFDocument } from 'pdf-lib';
import { descendants, vector, raster, download, type PictureExport } from '@pinraft/react';

export const pdfExport: PictureExport = {
  label: 'Export PDF',
  async run({ scene, frames, title }) {
    const pdf = await PDFDocument.create();
    pdf.setTitle(title);
    pdf.setCreator('Pinraft');
    for (const frame of frames.length ? frames : [undefined]) {
      const members = frame && descendants(scene, [frame.id]);
      const items = frame
        ? [frame, ...scene.filter((s) => s.id !== frame.id && members!.has(s.id))].map((s) => ({
            ...s,
            to: undefined,
          }))
        : scene;
      const { svg, w, h } = vector(items, frame);
      const png = await raster(svg, w, h);
      const image = await pdf.embedPng(await png.arrayBuffer());
      const scale = Math.min(0.75, 14400 / Math.max(w, h));
      const width = w * scale,
        height = h * scale;
      const page = pdf.addPage([width, height]);
      page.drawImage(image, { x: 0, y: 0, width, height });
      await pdf.flush();
    }
    const bytes = await pdf.save();
    download(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), title + '.pdf');
  },
};
