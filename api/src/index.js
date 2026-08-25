import { app } from '@azure/functions';
import { PDFParse } from 'pdf-parse';
import { parseMedicalProcedures, parseRemuneration } from './parsers.js';

app.http('ProcessFile', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'ProcessFile',
  handler: processFile
});

async function processFile(request) {
  try {
    const payload = await request.json();
    if (!payload?.fileBase64 || !payload?.type) return error(400, 'Informe o arquivo PDF e o tipo de documento.');

    const pdf = Buffer.from(payload.fileBase64, 'base64');
    if (pdf.length === 0 || pdf.subarray(0, 4).toString() !== '%PDF')
      return error(400, 'O arquivo enviado não é um PDF válido.');

    const parser = new PDFParse({ data: pdf });
    let text;
    try {
      text = await extractTextInReadingOrder(parser);
    } finally {
      await parser.destroy();
    }

    const csv = payload.type === 'medical-procedures'
      ? parseMedicalProcedures(text)
      : payload.type === 'remuneration'
        ? parseRemuneration(text)
        : null;
    if (!csv) return error(400, 'Tipo de documento não suportado.');

    return {
      status: 200,
      body: csv,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="extracao.csv"'
      }
    };
  } catch (exception) {
    const message = exception instanceof Error ? exception.message : 'Não foi possível interpretar este PDF.';
    return error(422, message);
  }
}

function error(status, message) {
  return { status, body: message, headers: { 'content-type': 'text/plain; charset=utf-8' } };
}

// Some Unimed PDFs store their text by column. `getText()` then returns values
// before their procedure code on pages with many records. Rebuilding each page
// from its PDF coordinates restores the visual, top-to-bottom row order.
async function extractTextInReadingOrder(parser) {
  const document = await parser.load();
  const pages = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    const page = await document.getPage(number);
    const content = await page.getTextContent();
    const lines = [];
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const x = item.transform[4];
      const y = item.transform[5];
      let line = lines.find(candidate => Math.abs(candidate.y - y) < 2);
      if (!line) {
        line = { y, items: [] };
        lines.push(line);
      }
      line.items.push({ text: item.str, x });
    }
    pages.push(lines
      .sort((left, right) => right.y - left.y)
      .map(line => line.items.sort((left, right) => left.x - right.x).map(item => item.text).join(' '))
      .join('\n'));
    page.cleanup();
  }
  return pages.join('\n');
}
