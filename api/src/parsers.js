const locations = /\b(AMBL|CDT|HOSD|HOS|PS)\b/g;
const networks = /\b(RFACIL|RPLEN)\b/;
const money = /\b(?:\d{1,3}(?:\.\d{3})*,\d{2,4}|\d+,\d{2,4})\b/g;

export function parseMedicalProcedures(text) {
  const rows = [['Codigo', 'Descricao', 'Validade inicial', 'Validade final', 'Tipo Local PS', 'Rede', 'Vlr. CO', 'Vlr. HM']];
  for (const { code, block } of codeBlocks(text)) {
    const description = block.match(/^-\s*(.*?)\s*VALIDADE INICIAL:/)?.[1]?.trim() ?? '';
    const initialDate = firstDate(between(block, 'VALIDADE INICIAL:', 'VALIDADE FINAL:'));
    const finalDate = firstDate(until(block, 'VALIDADE FINAL:', ['TIPO LOCAL PS', 'TIPO LOCAL']));

    for (const location of findLocations(block)) {
      const [coValue, hmValue] = procedureValues(location.segment);
      rows.push([code, description, initialDate, finalDate, location.type, location.network, coValue, hmValue]);
    }
  }
  if (rows.length === 1) throw new Error('Nenhum procedimento foi identificado. Confirme se o PDF é uma tabela de procedimentos Unimed.');
  return toCsv(rows);
}

export function parseRemuneration(text) {
  const rows = [['Codigo', 'Descricao', 'Acomodacao', 'Codigo procedimento gerador', 'Procedimento gerador', 'Tipo local', 'Rede', 'Valor']];
  for (const { code, block } of codeBlocks(text)) {
    const description = between(block, ' - ', 'ACOMODAÇÃO:');
    const accommodation = between(block, 'ACOMODAÇÃO:', 'VALIDADE INICIAL:');
    const generators = [...block.matchAll(/(\d+)\s*-\s*(.*?)(?=\s+\d+\s*-|\s+TIPO LOCAL|$)/g)]
      .map(match => ({ code: match[1], name: match[2].trim() }));
    for (const location of findLocations(block)) {
      const value = firstMoney(location.segment);
      for (const generator of generators)
        rows.push([code, description, accommodation, generator.code, generator.name, location.type, location.network, value]);
    }
  }
  if (rows.length === 1) throw new Error('Nenhuma linha de remuneração foi identificada. Confirme o tipo do documento.');
  return toCsv(rows);
}

function* codeBlocks(text) {
  const normalized = text.toUpperCase().replace(/\s+/g, ' ').trim();
  for (const match of normalized.matchAll(/CÓDIGO:\s*(\d+)\s*(.*?)(?=CÓDIGO:|$)/gs))
    yield { code: match[1], block: match[2] };
}

function* findLocations(block) {
  const found = [...block.matchAll(locations)];
  for (let index = 0; index < found.length; index += 1) {
    const current = found[index];
    const segment = block.slice(current.index, found[index + 1]?.index ?? block.length);
    yield { type: current[1], network: segment.match(networks)?.[1] ?? '', segment };
  }
}

function procedureValues(segment) {
  const co = segment.match(/VLR\.?\s*CO\s*:?\s*((?:\d{1,3}(?:\.\d{3})*,\d{2,4}|\d+,\d{2,4}))/)?.[1];
  const hm = segment.match(/VLR\.?\s*HM\s*:?\s*((?:\d{1,3}(?:\.\d{3})*,\d{2,4}|\d+,\d{2,4}))/)?.[1];
  if (co || hm) return [formatMoney(co), formatMoney(hm)];

  const networkMatch = segment.match(networks);
  const values = [...(networkMatch ? segment.slice(networkMatch.index + networkMatch[0].length) : segment).matchAll(money)]
    .slice(0, 2).map(match => formatMoney(match[0]));
  return [values[0] ?? '', values[1] ?? ''];
}

function firstMoney(segment) { return formatMoney(segment.match(money)?.[0]); }
function formatMoney(value) { return value ? Number(value.replaceAll('.', '').replace(',', '.')).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : ''; }
function firstDate(value) { return value.match(/\b\d{2}\/\d{2}\/\d{4}\b/)?.[0] ?? ''; }
function between(text, start, end) { const from = text.indexOf(start); if (from < 0) return ''; const begin = from + start.length; const finish = text.indexOf(end, begin); return text.slice(begin, finish < 0 ? undefined : finish).trim(); }
function until(text, start, endings) { const from = text.indexOf(start); if (from < 0) return ''; const begin = from + start.length; const finish = endings.map(end => text.indexOf(end, begin)).filter(index => index >= 0); return text.slice(begin, finish.length ? Math.min(...finish) : undefined).trim(); }
function toCsv(rows) { return `\uFEFF${rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(';')).join('\r\n')}\r\n`; }
