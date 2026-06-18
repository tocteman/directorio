const { parse } = require('csv-parse/sync');

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .trim()
    .toLowerCase();
}

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '');
}

function pick(row, keys) {
  for (const key of keys) {
    const value = row[key];
    if (value && String(value).trim()) return String(value).trim();
  }

  return '';
}

function titleCase(value) {
  return String(value || '')
    .trim()
    .toLocaleLowerCase('es-EC')
    .replace(/(^|\s)\S/g, letter => letter.toLocaleUpperCase('es-EC'));
}

function splitName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { firstName: parts[0] || '', lastName: '' };
  }

  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts.at(-1),
  };
}

function createName(record) {
  if (record.contact_type === 'company') return record.business_name;
  return `${record.first_name} ${record.last_name}`.trim();
}

function buildDuplicateKeys(contact) {
  const keys = [];
  const identification = normalizeText(contact.identification_number);
  if (identification) keys.push(`identification:${identification}`);

  const email = normalizeText(contact.email);
  if (email) keys.push(`email:${email}`);

  const phone = normalizePhone(contact.phone);
  const name = normalizeText(contact.name);
  if (phone && name) keys.push(`name-phone:${contact.contact_type}:${name}:${phone}`);

  return keys;
}

function mapDirectorioRow(row) {
  const type = normalizeText(row.tipo);
  const contactType = type === 'empresa' ? 'company' : 'person';
  const firstName = titleCase(row.nombres);
  const lastName = titleCase(row.apellidos);
  const businessName = pick(row, ['razon_social', 'razón_social']);

  const contact = {
    contact_type: contactType,
    first_name: contactType === 'person' ? firstName : '',
    last_name: contactType === 'person' ? lastName : '',
    business_name: contactType === 'company' ? businessName : '',
    identification_number: '',
    phone: pick(row, ['telefono', 'teléfono']),
    email: pick(row, ['email']),
    address: pick(row, ['direccion', 'dirección']),
  };

  return {
    ...contact,
    name: createName(contact),
  };
}

function mapGoogleRow(row) {
  const fullName = pick(row, ['Name']);
  const givenName = pick(row, ['Given Name']);
  const familyName = pick(row, ['Family Name']);
  const organization = pick(row, ['Organization 1 - Name']);
  const split = splitName(fullName);
  const firstName = givenName || split.firstName;
  const lastName = familyName || split.lastName;
  const isCompany = organization && !firstName && !lastName;

  const contact = {
    contact_type: isCompany ? 'company' : 'person',
    first_name: isCompany ? '' : firstName,
    last_name: isCompany ? '' : lastName,
    business_name: isCompany ? organization : '',
    identification_number: '',
    phone: pick(row, ['Phone 1 - Value', 'Phone 2 - Value']),
    email: pick(row, ['E-mail 1 - Value', 'E-mail 2 - Value']),
    address: pick(row, ['Address 1 - Formatted', 'Address 2 - Formatted']),
  };

  return {
    ...contact,
    name: createName(contact),
  };
}

function isDirectorioCsv(headers) {
  return headers.includes('tipo')
    && headers.includes('telefono')
    && headers.includes('email');
}

function isGoogleCsv(headers) {
  return headers.includes('Name')
    || headers.includes('Given Name')
    || headers.includes('E-mail 1 - Value')
    || headers.includes('Phone 1 - Value');
}

function parseContactsCsv(content) {
  const rows = parse(content, {
    columns: true,
    bom: true,
    skip_empty_lines: true,
    trim: true,
  });

  if (rows.length === 0) return [];

  const headers = Object.keys(rows[0]);
  const mapper = isDirectorioCsv(headers)
    ? mapDirectorioRow
    : isGoogleCsv(headers)
      ? mapGoogleRow
      : null;

  if (!mapper) {
    throw new Error('Formato de CSV no reconocido.');
  }

  return rows
    .map(mapper)
    .filter(contact => contact.name && (contact.phone || contact.email));
}

module.exports = {
  buildDuplicateKeys,
  parseContactsCsv,
};
