function normalizeText(value) {
  return (value || '').trim();
}

function normalizeHeader(value) {
  return normalizeText(value)
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function parseCsv(text) {
  const rows = [];
  let field = '';
  let row = [];
  let inQuotes = false;
  const source = String(text || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    const next = source[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      row.push(field);
      field = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') {
        i += 1;
      }
      row.push(field);
      field = '';
      if (row.some(value => value.trim() !== '')) {
        rows.push(row);
      }
      row = [];
      continue;
    }

    field += char;
  }

  row.push(field);
  if (row.some(value => value.trim() !== '')) {
    rows.push(row);
  }

  if (rows.length === 0) {
    return [];
  }

  const headers = rows[0].map(normalizeHeader);
  return rows.slice(1).map((values, index) => {
    const record = { rowNumber: index + 2 };

    headers.forEach((header, headerIndex) => {
      record[header] = normalizeText(values[headerIndex]);
    });

    return record;
  });
}

function firstValue(row, keys) {
  for (const key of keys) {
    const value = row[normalizeHeader(key)];
    if (value) return value;
  }

  return '';
}

function mapLocalCsv(row) {
  const type = firstValue(row, ['tipo']).toLowerCase();
  const contact_type = type === 'empresa' || type === 'company' ? 'company' : 'person';
  const first_name = firstValue(row, ['nombres', 'first_name']);
  const last_name = firstValue(row, ['apellidos', 'last_name']);
  const business_name = firstValue(row, ['razon_social', 'business_name', 'empresa']);
  const name = contact_type === 'company'
    ? business_name
    : `${first_name} ${last_name}`.trim();

  return {
    contact_type,
    name,
    first_name: contact_type === 'person' ? first_name : null,
    last_name: contact_type === 'person' ? last_name : null,
    business_name: contact_type === 'company' ? business_name : null,
    identification_number: firstValue(row, ['identificacion', 'identification_number', 'cedula', 'ruc']) || null,
    phone: firstValue(row, ['telefono', 'phone']),
    email: firstValue(row, ['email', 'correo']),
    address: firstValue(row, ['direccion', 'address']),
  };
}

function mapGoogleCsv(row) {
  const first_name = firstValue(row, ['First Name', 'Given Name']);
  const last_name = firstValue(row, ['Last Name', 'Family Name']);
  const displayName = firstValue(row, ['Name', 'Full Name']);
  const business_name = firstValue(row, ['Organization 1 - Name', 'Organization Name', 'Company']);
  const personName = `${first_name} ${last_name}`.trim() || displayName;
  const contact_type = personName ? 'person' : 'company';
  const name = contact_type === 'company' ? business_name : personName;

  return {
    contact_type,
    name,
    first_name: contact_type === 'person' ? first_name || displayName : null,
    last_name: contact_type === 'person' ? last_name : null,
    business_name: contact_type === 'company' ? business_name : null,
    identification_number: firstValue(row, ['Identification Number', 'Identificacion']) || null,
    phone: firstValue(row, ['Phone 1 - Value', 'Phone', 'Mobile Phone']),
    email: firstValue(row, ['E-mail 1 - Value', 'Email', 'E-mail Address']),
    address: firstValue(row, ['Address 1 - Formatted', 'Address', 'Home Address']),
  };
}

function mapImportedContact(row) {
  const hasGoogleHeaders = [
    'e_mail_1_value',
    'phone_1_value',
    'address_1_formatted',
    'given_name',
    'family_name',
  ].some(key => Object.prototype.hasOwnProperty.call(row, key));

  return hasGoogleHeaders ? mapGoogleCsv(row) : mapLocalCsv(row);
}

function validateImportedContact(contact) {
  if (!['person', 'company'].includes(contact.contact_type)) {
    return 'tipo no reconocido';
  }

  if (!contact.name) {
    return 'nombre vacio';
  }

  if (contact.contact_type === 'person' && !contact.first_name && !contact.last_name) {
    return 'persona sin nombres';
  }

  if (contact.contact_type === 'company' && !contact.business_name) {
    return 'empresa sin razon social';
  }

  return null;
}

function createContactsImportService({ contactsRepository }) {
  return {
    importCsv(text) {
      const rows = parseCsv(text);
      const summary = {
        totalRows: rows.length,
        created: 0,
        skipped: 0,
        invalid: 0,
        details: [],
      };

      for (const row of rows) {
        const contact = mapImportedContact(row);
        const error = validateImportedContact(contact);

        if (error) {
          summary.invalid += 1;
          summary.details.push({ rowNumber: row.rowNumber, status: 'invalid', message: error });
          continue;
        }

        const duplicate = contactsRepository.findDuplicateContact(contact);
        if (duplicate) {
          summary.skipped += 1;
          summary.details.push({
            rowNumber: row.rowNumber,
            status: 'skipped',
            message: `duplicado de ${duplicate.name}`,
          });
          continue;
        }

        try {
          contactsRepository.createContact(contact);
          summary.created += 1;
          summary.details.push({ rowNumber: row.rowNumber, status: 'created', message: contact.name });
        } catch (error) {
          if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
            summary.skipped += 1;
            summary.details.push({
              rowNumber: row.rowNumber,
              status: 'skipped',
              message: 'duplicado omitido por restriccion de la base',
            });
            continue;
          }

          if (error.code === 'SQLITE_CONSTRAINT_CHECK' || error.code === 'SQLITE_CONSTRAINT_NOTNULL') {
            summary.invalid += 1;
            summary.details.push({
              rowNumber: row.rowNumber,
              status: 'invalid',
              message: 'fila incompatible con las reglas de la base',
            });
            continue;
          }

          throw error;
        }
      }

      return summary;
    },
  };
}

module.exports = createContactsImportService;
