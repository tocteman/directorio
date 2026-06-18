const { parseCsv } = require('./csvParser');
const { validarIdentificacion } = require('../validators/ecuadorIdentification');

const contactTypes = new Set(['person', 'company']);

function clean(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function isBlank(value) {
  return !clean(value);
}

function normalizeText(value) {
  return clean(value)
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase();
}

function normalizeEmail(value) {
  return clean(value).toLowerCase();
}

function normalizeIdentification(value) {
  return clean(value).replace(/\D/g, '');
}

function normalizePhone(value) {
  let digits = clean(value).replace(/\D/g, '');

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  if (digits.startsWith('593') && digits.length > 3) {
    digits = `0${digits.slice(3)}`;
  }

  return digits;
}

function pick(values, keys) {
  for (const key of keys) {
    const value = clean(values[key]);
    if (value) return value;
  }

  return '';
}

function splitName(value) {
  const parts = clean(value).split(' ').filter(Boolean);

  if (parts.length === 0) {
    return { firstName: '', lastName: '' };
  }

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

function buildAddress(values) {
  return [
    pick(values, ['address_1_street', 'street']),
    pick(values, ['address_1_city', 'city']),
    pick(values, ['address_1_region', 'region']),
    pick(values, ['address_1_country', 'country']),
  ].filter(Boolean).join(', ');
}

function inferContactType({ typeValue, firstName, lastName, displayName, businessName }) {
  const normalizedType = normalizeText(typeValue);

  if (['empresa', 'company', 'organizacion', 'organization'].includes(normalizedType)) {
    return 'company';
  }

  if (['persona', 'person'].includes(normalizedType)) {
    return 'person';
  }

  if (businessName && !firstName && !lastName) {
    if (!displayName || normalizeText(displayName) === normalizeText(businessName)) {
      return 'company';
    }
  }

  return 'person';
}

function mapRecordToContact(values) {
  const typeValue = pick(values, ['tipo', 'contact_type', 'type', 'tipo_de_contacto']);
  const displayName = pick(values, ['name', 'full_name', 'display_name', 'nombre_completo', 'nombre']);
  const businessName = pick(values, [
    'razon_social',
    'business_name',
    'organization_1_name',
    'organization_name',
    'organizacion',
    'empresa',
    'company',
  ]);
  let firstName = pick(values, ['nombres', 'first_name', 'given_name', 'given']);
  let lastName = pick(values, ['apellidos', 'last_name', 'family_name', 'family']);
  const email = pick(values, ['email', 'correo', 'correo_electronico', 'e_mail_1_value', 'email_1_value']);
  const phone = pick(values, ['telefono', 'phone', 'phone_1_value', 'mobile_phone', 'telefono_1_valor']);
  const address = pick(values, ['direccion', 'address', 'address_1_formatted']) || buildAddress(values);
  const identificationNumber = pick(values, [
    'identificacion',
    'identification_number',
    'numero_de_identificacion',
    'cedula',
    'ruc',
  ]);
  const contactType = inferContactType({
    typeValue,
    firstName,
    lastName,
    displayName,
    businessName,
  });

  if (contactType === 'company') {
    const name = businessName || displayName || clean(`${firstName} ${lastName}`);

    return {
      contact_type: 'company',
      name,
      first_name: null,
      last_name: null,
      business_name: name,
      identification_number: identificationNumber,
      phone,
      email,
      address,
    };
  }

  if (!firstName && !lastName && displayName) {
    const split = splitName(displayName);
    firstName = split.firstName;
    lastName = split.lastName;
  }

  const name = clean(`${firstName} ${lastName}`) || displayName || businessName;

  return {
    contact_type: 'person',
    name,
    first_name: firstName || name,
    last_name: lastName,
    business_name: null,
    identification_number: identificationNumber,
    phone,
    email,
    address,
  };
}

function validateImportedContact(contact) {
  if (!contactTypes.has(contact.contact_type)) {
    return 'Tipo de contacto no valido.';
  }

  if (!contact.name) {
    return 'Fila sin nombre, nombres o razon social.';
  }

  if (contact.identification_number && !validarIdentificacion(contact.contact_type, contact.identification_number)) {
    return 'Identificación inválida.';
  }

  return null;
}

function duplicateKeys(contact) {
  const keys = [];
  const identification = normalizeIdentification(contact.identification_number);
  const email = normalizeEmail(contact.email);
  const phone = normalizePhone(contact.phone);
  const name = normalizeText(contact.name);

  if (identification) {
    keys.push(['identification', identification]);
  }

  if (email) {
    keys.push(['email', email]);
  }

  if (name && phone) {
    keys.push(['namePhone', `${name}|${phone}`]);
  }

  return keys;
}

function createKnownContacts(contacts) {
  const maps = {
    identification: new Map(),
    email: new Map(),
    namePhone: new Map(),
  };

  function remember(contact) {
    for (const [type, key] of duplicateKeys(contact)) {
      if (!maps[type].has(key)) {
        maps[type].set(key, contact);
      }
    }
  }

  contacts.forEach(remember);

  return {
    remember,
    findDuplicate(contact) {
      for (const [type, key] of duplicateKeys(contact)) {
        const duplicate = maps[type].get(key);
        if (duplicate) {
          return { duplicate, duplicateBy: type };
        }
      }

      return null;
    },
  };
}

function mergeMissingFields(existing, incoming) {
  const merged = { ...existing };
  const changedFields = [];
  const commonFields = ['phone', 'email', 'address'];
  const typeScopedFields = existing.contact_type === incoming.contact_type
    ? ['first_name', 'last_name', 'business_name', 'identification_number']
    : [];

  for (const field of [...commonFields, ...typeScopedFields]) {
    if (isBlank(merged[field]) && !isBlank(incoming[field])) {
      merged[field] = incoming[field];
      changedFields.push(field);
    }
  }

  return { merged, changedFields };
}

function compactContact(contact) {
  return {
    contact_type: contact.contact_type,
    name: clean(contact.name),
    first_name: clean(contact.first_name) || null,
    last_name: clean(contact.last_name) || null,
    business_name: clean(contact.business_name) || null,
    identification_number: clean(contact.identification_number) || null,
    phone: clean(contact.phone) || null,
    email: clean(contact.email) || null,
    address: clean(contact.address) || null,
  };
}

function decodeCsvBuffer(buffer) {
  if (!buffer || buffer.length === 0) return '';

  const utf8 = buffer.toString('utf8').replace(/^\uFEFF/, '');

  if (utf8.includes('\uFFFD')) {
    return buffer.toString('latin1').replace(/^\uFEFF/, '');
  }

  return utf8;
}

function createEmptyResult() {
  return {
    totalRows: 0,
    imported: 0,
    duplicated: 0,
    updated: 0,
    invalid: 0,
    rows: [],
  };
}

function createContactsImporter({ contactsRepository }) {
  function analyzeCsv(csvContent, options = {}) {
    const dryRun = Boolean(options.dryRun);

    function execute() {
      const parsed = parseCsv(csvContent);
      const result = createEmptyResult();
      const knownContacts = createKnownContacts(contactsRepository.listContacts());

      result.totalRows = parsed.records.length;

      for (const record of parsed.records) {
        const contact = compactContact(mapRecordToContact(record.values));
        const error = validateImportedContact(contact);

        if (error) {
          result.invalid += 1;
          result.rows.push({
            rowNumber: record.rowNumber,
            action: 'invalid',
            name: contact.name,
            reason: error,
          });
          continue;
        }

        const match = knownContacts.findDuplicate(contact);

        if (match) {
          const { merged, changedFields } = mergeMissingFields(match.duplicate, contact);
          result.duplicated += 1;

          if (changedFields.length > 0) {
            result.updated += 1;

            if (!dryRun) {
              contactsRepository.updateContact(match.duplicate.id, merged);
            }

            Object.assign(match.duplicate, merged);
            knownContacts.remember(match.duplicate);
          }

          result.rows.push({
            rowNumber: record.rowNumber,
            action: changedFields.length > 0 ? 'updated' : 'duplicate',
            name: contact.name,
            matchedName: match.duplicate.name,
            duplicateBy: match.duplicateBy,
            updatedFields: changedFields.join(', '),
          });
          continue;
        }

        const id = dryRun ? null : contactsRepository.createContact(contact);
        const savedContact = { ...contact, id };
        knownContacts.remember(savedContact);
        result.imported += 1;
        result.rows.push({
          rowNumber: record.rowNumber,
          action: 'imported',
          name: contact.name,
        });
      }

      return result;
    }

    if (dryRun) {
      return execute();
    }

    return contactsRepository.runInTransaction(execute);
  }

  return {
    previewCsv(csvContent) {
      return analyzeCsv(csvContent, { dryRun: true });
    },

    importCsv(csvContent) {
      return analyzeCsv(csvContent, { dryRun: false });
    },
  };
}

module.exports = {
  createContactsImporter,
  decodeCsvBuffer,
  mapRecordToContact,
  normalizePhone,
};
