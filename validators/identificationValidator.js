function normalizeNumber(numero) {
  return String(numero || '').trim();
}

function isNumericWithLength(numero, length) {
  return new RegExp(`^\\d{${length}}$`).test(numero);
}

function hasValidProvince(numero) {
  const province = Number(numero.slice(0, 2));
  return (province >= 1 && province <= 24) || province === 30;
}

function hasValidEstablishment(numero) {
  return Number(numero.slice(-3)) >= 1;
}

function module10CheckDigit(digits) {
  const coefficients = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  const total = coefficients.reduce((sum, coefficient, index) => {
    const value = Number(digits[index]) * coefficient;
    return sum + (value > 9 ? value - 9 : value);
  }, 0);

  return (10 - (total % 10)) % 10;
}

function module11CheckDigit(digits, coefficients) {
  const total = coefficients.reduce((sum, coefficient, index) => {
    return sum + Number(digits[index]) * coefficient;
  }, 0);
  const remainder = total % 11;

  if (remainder === 0) return 0;

  const digit = 11 - remainder;
  return digit === 10 ? null : digit;
}

function validarCedula(numero) {
  const value = normalizeNumber(numero);

  if (!isNumericWithLength(value, 10)) return false;
  if (!hasValidProvince(value)) return false;
  if (Number(value[2]) > 5) return false;

  return module10CheckDigit(value.slice(0, 9)) === Number(value[9]);
}

function getRucKind(numero) {
  const value = normalizeNumber(numero);

  if (!isNumericWithLength(value, 13)) return null;
  if (!hasValidProvince(value)) return null;
  if (!hasValidEstablishment(value)) return null;

  const thirdDigit = Number(value[2]);

  if (thirdDigit >= 0 && thirdDigit <= 5) {
    return validarCedula(value.slice(0, 10)) ? 'persona' : null;
  }

  if (thirdDigit === 6) {
    const checkDigit = module11CheckDigit(value.slice(0, 8), [3, 2, 7, 6, 5, 4, 3, 2]);
    return checkDigit === Number(value[8]) ? 'empresa' : null;
  }

  if (thirdDigit === 9) {
    const checkDigit = module11CheckDigit(value.slice(0, 9), [4, 3, 2, 7, 6, 5, 4, 3, 2]);
    return checkDigit === Number(value[9]) ? 'empresa' : null;
  }

  return null;
}

function validarRuc(numero) {
  return getRucKind(numero) !== null;
}

function validarIdentificacion(contactType, numero) {
  if (contactType === 'persona') {
    return validarCedula(numero) || getRucKind(numero) === 'persona';
  }

  if (contactType === 'empresa') {
    return getRucKind(numero) === 'empresa';
  }

  return false;
}

module.exports = {
  validarCedula,
  validarRuc,
  validarIdentificacion,
  getRucKind,
};
