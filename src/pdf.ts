import { PDFDocument } from 'pdf-lib';
import { frameScene, vector, raster, download, type PictureExport } from '@pinraft/react';

export const pdfExport: PictureExport = {
  label: 'Export PDF',
  async run({ scene, frames, title }) {
    const pdf = await PDFDocument.create();
    pdf.setTitle(title);
    pdf.setCreator('Pinraft');
    for (const frame of frames.length ? frames : [undefined]) {
      const items = (frame ? frameScene(scene, frame) : scene).map((s) =>
        s.kind !== 'wire' && s.to ? { ...s, to: undefined } : s,
      );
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
