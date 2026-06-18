'use strict';

const VALID_PROVINCES = new Set([
  '01','02','03','04','05','06','07','08','09','10',
  '11','12','13','14','15','16','17','18','19','20',
  '21','22','23','24','30',
]);

function digits(s) {
  return typeof s === 'string' && /^\d+$/.test(s);
}

// Módulo 10 — verifica los primeros 9 dígitos de una cédula.
// Multiplicadores alternos [2,1,2,1,2,1,2,1,2]; si el producto >= 10 se resta 9.
// El resultado mod 10 comparado contra el dígito 10 es el verificador.
function mod10(numero) {
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let n = parseInt(numero[i]) * (i % 2 === 0 ? 2 : 1);
    if (n >= 10) n -= 9;
    sum += n;
  }
  const check = sum % 10 === 0 ? 0 : 10 - (sum % 10);
  return check === parseInt(numero[9]);
}

// Módulo 11 para RUC de sociedad privada (3er dígito = 9).
// Coeficientes sobre los primeros 9 dígitos; verificador es el dígito 10.
function mod11privada(numero) {
  const coef = [4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = coef.reduce((acc, c, i) => acc + c * parseInt(numero[i]), 0);
  const rem = 11 - (sum % 11);
  const check = rem === 11 ? 0 : rem === 10 ? null : rem;
  if (check === null) return false;
  return check === parseInt(numero[9]);
}

// Módulo 11 para RUC de entidad pública (3er dígito = 6).
// Coeficientes sobre los primeros 8 dígitos; verificador es el dígito 9.
function mod11publica(numero) {
  const coef = [3, 2, 7, 6, 5, 4, 3, 2];
  const sum = coef.reduce((acc, c, i) => acc + c * parseInt(numero[i]), 0);
  const rem = 11 - (sum % 11);
  const check = rem === 11 ? 0 : rem === 10 ? null : rem;
  if (check === null) return false;
  return check === parseInt(numero[8]);
}

function validateCedula(numero) {
  if (!digits(numero) || numero.length !== 10) return false;
  if (!VALID_PROVINCES.has(numero.slice(0, 2))) return false;
  const tercero = parseInt(numero[2]);
  if (tercero > 5) return false;
  return mod10(numero);
}

function validateRuc(numero) {
  if (!digits(numero) || numero.length !== 13) return false;
  if (!VALID_PROVINCES.has(numero.slice(0, 2))) return false;

  const tercero = parseInt(numero[2]);
  const establecimiento = numero.slice(10);

  if (establecimiento === '000') return false;

  if (tercero <= 5) {
    // RUC de persona natural: los primeros 10 dígitos forman una cédula válida
    return validateCedula(numero.slice(0, 10));
  }

  if (tercero === 6) {
    // Entidad pública
    return mod11publica(numero);
  }

  if (tercero === 9) {
    // Sociedad privada
    return mod11privada(numero);
  }

  return false;
}

// Valida según el tipo de contacto ('persona' → cédula, 'empresa' → RUC)
function validateIdentification(type, identification) {
  if (type === 'persona') return validateCedula(identification);
  if (type === 'empresa') return validateRuc(identification);
  return false;
}

module.exports = { validateCedula, validateRuc, validateIdentification };
