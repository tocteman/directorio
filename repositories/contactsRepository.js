const Fuse = require('fuse.js');

function normalize(s) {
  if (!s) return '';
  return s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
}

function optionalValue(value) {
  return value || null;
}

function createContactsRepository(db) {
  let fuseIndex = null;

  function buildIndex() {
    const contacts = db.prepare('SELECT * FROM contacts ORDER BY name').all();
    fuseIndex = new Fuse(contacts, {
      keys: [
        { name: 'name', getFn: c => normalize(c.name) },
        { name: 'phone', getFn: c => normalize(c.phone) },
        { name: 'email', getFn: c => normalize(c.email) },
        { name: 'identification_number', getFn: c => normalize(c.identification_number) },
        { name: 'contact_type', getFn: c => normalize(c.contact_type) },
      ],
      threshold: 0.4,
    });
    return fuseIndex;
  }

  return {
    listContacts() {
      return db.prepare('SELECT * FROM contacts ORDER BY name').all();
    },

    findContactById(id) {
      return db.prepare('SELECT * FROM contacts WHERE id = ?').get(id);
    },

    createContact({
      name,
      contact_type,
      first_name,
      last_name,
      business_name,
      identification_number,
      phone,
      email,
    }) {
      const result = db.prepare(`
        INSERT INTO contacts (
          name,
          contact_type,
          first_name,
          last_name,
          business_name,
          identification_number,
          phone,
          email
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        name,
        contact_type || 'persona',
        optionalValue(first_name),
        optionalValue(last_name),
        optionalValue(business_name),
        optionalValue(identification_number),
        optionalValue(phone),
        optionalValue(email)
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

    updateContact(id, {
      name,
      contact_type,
      first_name,
      last_name,
      business_name,
      identification_number,
      phone,
      email,
    }) {
      const result = db.prepare(`
        UPDATE contacts
        SET
          name = ?,
          contact_type = ?,
          first_name = ?,
          last_name = ?,
          business_name = ?,
          identification_number = ?,
          phone = ?,
          email = ?
        WHERE id = ?
      `).run(
        name,
        contact_type || 'persona',
        optionalValue(first_name),
        optionalValue(last_name),
        optionalValue(business_name),
        optionalValue(identification_number),
        optionalValue(phone),
        optionalValue(email),
        id
      );

      fuseIndex = null;
      return result;
    },
  };
}

module.exports = createContactsRepository;
