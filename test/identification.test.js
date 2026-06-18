const assert = require('node:assert/strict');
const test = require('node:test');

const {
  validarCedula,
  validarRuc,
  validarIdentificacion,
  getRucKind,
} = require('../validators/identificationValidator');

const cedulasValidas = [
  '1712345675',
  '1700102039',
  '1804455663',
  '0109988774',
  '2212345678',
  '0500123492',
];

const cedulasInvalidas = [
  '1712345670',
  '0012345675',
  '2512345675',
  '1762345675',
  '171234567',
  '17123456755',
  '17123456X5',
];

const rucsValidos = [
  '1790085783001',
  '1760001040001',
  '1790001237001',
  '0991122338001',
  '0162345670001',
  '1712345675001',
  '1700102039001',
];

const rucsInvalidos = [
  'AR1234567',
  '5790185783001',
  '4750185783001',
  '17900857A3001',
  '179008578300',
  '17900857830011',
  '9990085783001',
  '1790001239001',
  '1790001237000',
  '1770085783001',
];

for (const numero of cedulasValidas) {
  test(`validarCedula acepta ${numero}`, () => {
    assert.equal(validarCedula(numero), true);
  });
}

for (const numero of cedulasInvalidas) {
  test(`validarCedula rechaza ${numero}`, () => {
    assert.equal(validarCedula(numero), false);
  });
}

for (const numero of rucsValidos) {
  test(`validarRuc acepta ${numero}`, () => {
    assert.equal(validarRuc(numero), true);
  });
}

for (const numero of rucsInvalidos) {
  test(`validarRuc rechaza ${numero}`, () => {
    assert.equal(validarRuc(numero), false);
  });
}

test('validarIdentificacion acepta cedula o RUC natural para personas', () => {
  assert.equal(validarIdentificacion('persona', '1712345675'), true);
  assert.equal(validarIdentificacion('persona', '1712345675001'), true);
});

test('validarIdentificacion rechaza RUC empresarial para personas', () => {
  assert.equal(validarIdentificacion('persona', '1790085783001'), false);
});

test('validarIdentificacion acepta solo RUC empresarial para empresas', () => {
  assert.equal(validarIdentificacion('empresa', '1790085783001'), true);
  assert.equal(validarIdentificacion('empresa', '1760001040001'), true);
  assert.equal(validarIdentificacion('empresa', '1712345675001'), false);
  assert.equal(validarIdentificacion('empresa', '1712345675'), false);
});

test('getRucKind distingue RUC natural y empresarial', () => {
  assert.equal(getRucKind('1712345675001'), 'persona');
  assert.equal(getRucKind('1790085783001'), 'empresa');
});
