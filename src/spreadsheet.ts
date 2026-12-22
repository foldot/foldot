import {
  FileImportError,
  cellKey,
  shape,
  tableHeaderRows,
  type BoardTable,
  type FileImporter,
} from '@pinraft/react';

// First record supplies column names. Quoted newlines belong to the same cell.
// Reject oversize data while scanning so insertion never silently drops rows.
function records(text: string, separator: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    value = '',
    quoted = false,
    closed = false;
  function field() {
    if (row.length >= 100) throw new FileImportError('Use at most 100 columns.');
    if (value.length > 10000) throw new FileImportError('Use at most 10,000 characters per cell.');
    row.push(value);
    value = '';
    closed = false;
  }
  function record() {
    if (rows.length >= 1001) throw new FileImportError('Use at most 1,000 data rows.');
    field();
    rows.push(row);
    row = [];
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') value += c;
      else if (text[i + 1] === '"') {
        value += c;
        i++;
      } else {
        closed = true;
        quoted = false;
      }
    } else if (c === separator) field();
    else if (c === '\n' || c === '\r') {
      record();
      if (c === '\r' && text[i + 1] === '\n') i++;
    } else if (closed) throw new FileImportError('Check the text after a closing quote.');
    else if (c === '"' && !value) quoted = true;
    else value += c;
  }
  if (quoted) throw new FileImportError('Close the quoted cell before importing.');
  if (value || row.length || closed) record();
  return rows;
}
export const importTable: FileImporter = async (file) => {
  if (file.size > 2 * 1024 * 1024) throw new FileImportError('Choose a table file up to 2 MiB.');
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new FileImportError('Save the table in UTF-8 before importing.');
  }
  if (text.includes('\0')) throw new FileImportError('Save the table in UTF-8 before importing.');
  const [header, ...rows] = records(text, /\.tsv$/i.test(file.name) ? '\t' : ',');
  if (!header || !rows.length) throw new FileImportError('Include column names and at least one data row.');
  if (header.some((h) => h.length > 100 || /[\r\n]/.test(h)))
    throw new FileImportError('Use a single line of up to 100 characters per column name.');
  const width = Math.max(header.length, ...rows.map((row) => row.length));
  const columns = Array.from({ length: width }, (_, i) => ({
    id: 'column-' + (i + 1),
    title: header[i] ?? '',
  }));
  const cells: Record<string, string> = {};
  rows.forEach((row, i) =>
    row.forEach((value, j) => {
      if (value) cells[cellKey(i, columns[j].id)] = value;
    }),
  );
  const table: BoardTable = { columns, cells, rowCount: rows.length };
  const title = file.name.replace(/\.(t|c)sv$/i, '');
  return {
    version: 1,
    title,
    shapes: [
      shape('table', 0, 0, {
        table,
        width: width * 162,
        height: (rows.length + tableHeaderRows(table)) * 42,
        ink: '#203835',
        fill: '#ffffff',
      }),
    ],
  };
};
