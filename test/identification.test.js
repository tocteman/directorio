const assert = require('node:assert/strict');
const test = require('node:test');

const { validateCedula, validateRuc, validateIdentification } = require('../lib/identification');

// ── Cédulas válidas ───────────────────────────────────────────────────────────

test('validateCedula: acepta cédulas válidas', () => {
  const validas = [
    '1712345675', // provincia 17
    '1700102039', // provincia 17
    '1804455663', // provincia 18
    '0109988774', // provincia 01
    '2212345678', // provincia 22
    '0500123492', // provincia 05
  ];
  for (const c of validas) {
    assert.equal(validateCedula(c), true, `esperaba válida: ${c}`);
  }
});

// ── Cédulas inválidas ─────────────────────────────────────────────────────────

test('validateCedula: rechaza dígito verificador incorrecto', () => {
  assert.equal(validateCedula('1712345670'), false);
});

test('validateCedula: rechaza provincia 00', () => {
  assert.equal(validateCedula('0012345675'), false);
});

test('validateCedula: rechaza provincia 25 (inexistente)', () => {
  assert.equal(validateCedula('2512345675'), false);
});

test('validateCedula: rechaza tercer dígito 6 (solo válidos 0–5 en cédula)', () => {
  assert.equal(validateCedula('1762345675'), false);
});

test('validateCedula: rechaza longitud incorrecta', () => {
  assert.equal(validateCedula('171234567'),   false); // 9 dígitos
  assert.equal(validateCedula('17123456755'), false); // 11 dígitos
});

test('validateCedula: rechaza caracteres no numéricos', () => {
  assert.equal(validateCedula('17123456X5'), false);
});

// ── RUC válidos ───────────────────────────────────────────────────────────────

test('validateRuc: acepta RUC de sociedad privada (3er dígito 9)', () => {
  assert.equal(validateRuc('1790085783001'), true); // [ORACLE]
  assert.equal(validateRuc('1790001237001'), true);
  assert.equal(validateRuc('0991122338001'), true);
});

test('validateRuc: acepta RUC de entidad pública (3er dígito 6)', () => {
  assert.equal(validateRuc('1760001040001'), true); // [ORACLE]
  assert.equal(validateRuc('0162345670001'), true);
});

test('validateRuc: acepta RUC de persona natural (cédula válida + 001)', () => {
  assert.equal(validateRuc('1712345675001'), true);
  assert.equal(validateRuc('1700102039001'), true);
});

// ── RUC inválidos ─────────────────────────────────────────────────────────────

test('validateRuc: rechaza provincia inválida', () => {
  assert.equal(validateRuc('5790185783001'), false); // provincia 57
  assert.equal(validateRuc('9990085783001'), false); // provincia 99
});

test('validateRuc: rechaza tercer dígito 7 (no corresponde a ningún tipo)', () => {
  assert.equal(validateRuc('1770085783001'), false);
});

test('validateRuc: rechaza tercer dígito 4 con provincia 47 inválida', () => {
  assert.equal(validateRuc('4750185783001'), false);
});

test('validateRuc: rechaza dígito verificador incorrecto', () => {
  assert.equal(validateRuc('1790001239001'), false); // sociedad privada
});

test('validateRuc: rechaza establecimiento 000', () => {
  assert.equal(validateRuc('1790001237000'), false);
});

test('validateRuc: rechaza longitud incorrecta', () => {
  assert.equal(validateRuc('179008578300'),  false); // 12 dígitos
  assert.equal(validateRuc('17900857830011'), false); // 14 dígitos
  assert.equal(validateRuc('AR1234567'),      false); // no numérico / corto
});

test('validateRuc: rechaza caracteres no numéricos', () => {
  assert.equal(validateRuc('17900857A3001'), false);
});

// ── validateIdentification ────────────────────────────────────────────────────

test('validateIdentification: persona acepta cédula válida', () => {
  assert.equal(validateIdentification('persona', '1712345675'), true);
});

test('validateIdentification: empresa acepta RUC válido', () => {
  assert.equal(validateIdentification('empresa', '1790085783001'), true);
});

test('validateIdentification: persona rechaza RUC', () => {
  assert.equal(validateIdentification('persona', '1790085783001'), false);
});

test('validateIdentification: empresa rechaza cédula', () => {
  assert.equal(validateIdentification('empresa', '1712345675'), false);
});

test('validateIdentification: tipo desconocido siempre rechaza', () => {
  assert.equal(validateIdentification('otro', '1712345675'), false);
});
