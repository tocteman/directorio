const VALID_PROVINCES = new Set([
  '01', '02', '03', '04', '05', '06', '07', '08', '09', '10',
  '11', '12', '13', '14', '15', '16', '17', '18', '19', '20',
  '21', '22', '23', '24', '30',
]);

function onlyDigits(value) {
  return /^\d+$/.test(value);
}

function hasValidProvince(value) {
  return VALID_PROVINCES.has(value.slice(0, 2));
}

function module10CheckDigit(firstNineDigits) {
  const coefficients = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  const sum = coefficients.reduce((total, coefficient, index) => {
    const product = Number(firstNineDigits[index]) * coefficient;
    return total + (product > 9 ? product - 9 : product);
  }, 0);
  return sum % 10 === 0 ? 0 : 10 - (sum % 10);
}

function module11CheckDigit(digits, coefficients) {
  const sum = coefficients.reduce((total, coefficient, index) => (
    total + Number(digits[index]) * coefficient
  ), 0);
  const remainder = sum % 11;
  return remainder === 0 ? 0 : 11 - remainder;
}

function isValidCedula(value) {
  if (!/^\d{10}$/.test(value)) return false;
  if (!hasValidProvince(value)) return false;
  if (Number(value[2]) > 5) return false;

  return module10CheckDigit(value.slice(0, 9)) === Number(value[9]);
}

function hasValidEstablishment(value) {
  return Number(value.slice(10, 13)) >= 1;
}

function isValidNaturalPersonRuc(value) {
  return /^\d{13}$/.test(value)
    && hasValidProvince(value)
    && hasValidEstablishment(value)
    && Number(value[2]) <= 5
    && isValidCedula(value.slice(0, 10));
}

function isValidPrivateCompanyRuc(value) {
  if (!/^\d{13}$/.test(value)) return false;
  if (!hasValidProvince(value)) return false;
  if (!hasValidEstablishment(value)) return false;
  if (value[2] !== '9') return false;

  return module11CheckDigit(value.slice(0, 9), [4, 3, 2, 7, 6, 5, 4, 3, 2]) === Number(value[9]);
}

function isValidPublicCompanyRuc(value) {
  if (!/^\d{13}$/.test(value)) return false;
  if (!hasValidProvince(value)) return false;
  if (!hasValidEstablishment(value)) return false;
  if (value[2] !== '6') return false;

  return module11CheckDigit(value.slice(0, 8), [3, 2, 7, 6, 5, 4, 3, 2]) === Number(value[8]);
}

function isValidCompanyRuc(value) {
  return isValidPrivateCompanyRuc(value) || isValidPublicCompanyRuc(value);
}

function isValidIdentification(contactType, value) {
  const identification = String(value || '').trim();
  if (!onlyDigits(identification)) return false;

  if (contactType === 'person') {
    return isValidCedula(identification) || isValidNaturalPersonRuc(identification);
  }

  if (contactType === 'company') {
    return isValidCompanyRuc(identification);
  }

  return false;
}

module.exports = {
  isValidCedula,
  isValidNaturalPersonRuc,
  isValidCompanyRuc,
  isValidIdentification,
};
