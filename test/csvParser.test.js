const assert = require('node:assert/strict');
const test = require('node:test');

const { normalizeHeader, parseCsv } = require('../services/csvParser');

test('normalizeHeader removes accents and punctuation from CSV headers', () => {
  assert.equal(normalizeHeader('Razón social'), 'razon_social');
  assert.equal(normalizeHeader('E-mail 1 - Value'), 'e_mail_1_value');
});

test('parseCsv handles quoted commas, escaped quotes, and line breaks', () => {
  const csv = [
    'nombre,direccion,nota',
    '"Ana, Lopez","Calle 1',
    'Quito","Dice ""hola"""',
  ].join('\n');

  const parsed = parseCsv(csv);

  assert.deepEqual(parsed.headers, ['nombre', 'direccion', 'nota']);
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.records[0].values.nombre, 'Ana, Lopez');
  assert.equal(parsed.records[0].values.direccion, 'Calle 1\nQuito');
  assert.equal(parsed.records[0].values.nota, 'Dice "hola"');
});
