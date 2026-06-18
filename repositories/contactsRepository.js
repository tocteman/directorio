const Fuse = require('fuse.js');

function normalize(s) {
  if (!s) return '';
  return s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
}

function normalizePhone(s) {
  return (s || '').replace(/\D/g, '');
}

function normalizeContactType(value) {
  if (value === 'empresa') return 'company';
  if (value === 'persona') return 'person';
  return value;
}

function createContactsRepository(db) {
  let fuseIndex = null;
  let usesSpanishContactTypes = null;

  function hasSpanishContactTypes() {
    if (usesSpanishContactTypes !== null) return usesSpanishContactTypes;

    const table = db.prepare(`
      SELECT sql FROM sqlite_master
      WHERE type = 'table' AND name = 'contacts'
    `).get();

    usesSpanishContactTypes = Boolean(table?.sql?.includes("'persona'"));
    return usesSpanishContactTypes;
  }

  function toDbContactType(value) {
    if (!hasSpanishContactTypes()) return value;
    return value === 'company' ? 'empresa' : 'persona';
  }

  function fromDbContact(row) {
    if (!row) return row;
    return {
      ...row,
      contact_type: normalizeContactType(row.contact_type),
    };
  }

  function buildIndex() {
    const contacts = db.prepare('SELECT * FROM contacts ORDER BY name').all().map(fromDbContact);
    fuseIndex = new Fuse(contacts, {
      keys: [
        { name: 'name',  getFn: c => normalize(c.name) },
        { name: 'identification_number', getFn: c => normalize(c.identification_number) },
        { name: 'first_name', getFn: c => normalize(c.first_name) },
        { name: 'last_name', getFn: c => normalize(c.last_name) },
        { name: 'business_name', getFn: c => normalize(c.business_name) },
        { name: 'phone', getFn: c => normalize(c.phone) },
        { name: 'email', getFn: c => normalize(c.email) },
        { name: 'address', getFn: c => normalize(c.address) },
      ],
      threshold: 0.4,
    });
    return fuseIndex;
  }

  return {
    listContacts() {
      return db.prepare('SELECT * FROM contacts ORDER BY name').all().map(fromDbContact);
    },

    findContactById(id) {
      return fromDbContact(db.prepare('SELECT * FROM contacts WHERE id = ?').get(id));
    },

    createContact({ contact_type, name, first_name, last_name, business_name, identification_number, phone, email, address }) {
      const result = db.prepare(`
        INSERT INTO contacts (
          contact_type,
          name,
          first_name,
          last_name,
          business_name,
          identification_number,
          phone,
          email,
          address
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        toDbContactType(contact_type),
        name,
        first_name || null,
        last_name || null,
        business_name || null,
        identification_number || null,
        phone || null,
        email || null,
        address || null,
      );

      fuseIndex = null;
      return result.lastInsertRowid;
    },

    searchContacts(q) {
      const normalizedQ = normalize(q);
      if (!normalizedQ) return this.listContacts();

      const fuse = fuseIndex ?? buildIndex();
      return fuse.search(normalizedQ).map(r => r.item);
    },

    findDuplicateContact({ contact_type, name, phone, email }) {
      const normalizedEmail = normalize(email).trim();
      if (normalizedEmail) {
        const duplicateByEmail = db.prepare(`
          SELECT * FROM contacts
          WHERE email IS NOT NULL AND lower(email) = ?
          LIMIT 1
        `).get(normalizedEmail);

        if (duplicateByEmail) return fromDbContact(duplicateByEmail);
      }

      const normalizedPhone = normalizePhone(phone);
      if (normalizedPhone) {
        const contacts = db.prepare('SELECT * FROM contacts WHERE phone IS NOT NULL').all().map(fromDbContact);
        const duplicateByPhone = contacts.find(contact => normalizePhone(contact.phone) === normalizedPhone);

        if (duplicateByPhone) return duplicateByPhone;
      }

      const normalizedName = normalize(name).trim();
      if (normalizedName) {
        const contacts = db.prepare('SELECT * FROM contacts WHERE contact_type = ?').all(toDbContactType(contact_type)).map(fromDbContact);
        return contacts.find(contact => normalize(contact.name).trim() === normalizedName) || null;
      }

      return null;
    },

    updateContact(id, { contact_type, name, first_name, last_name, business_name, identification_number, phone, email, address }) {
      const result = db.prepare(`
        UPDATE contacts
        SET contact_type = ?,
            name = ?,
            first_name = ?,
            last_name = ?,
            business_name = ?,
            identification_number = ?,
            phone = ?,
            email = ?,
            address = ?
        WHERE id = ?
      `).run(
        toDbContactType(contact_type),
        name,
        first_name || null,
        last_name || null,
        business_name || null,
        identification_number,
        phone || null,
        email || null,
        address || null,
        id,
      );

      fuseIndex = null;
      return result;
    },
  };
}

module.exports = createContactsRepository;
