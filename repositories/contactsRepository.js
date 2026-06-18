const Fuse = require('fuse.js');

function normalize(s) {
  if (!s) return '';
  return s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
}

function createContactsRepository(db, options = {}) {
  let fuseIndex = null;
  const buildDuplicateKeys = options.buildDuplicateKeys;

  function buildIndex() {
    const contacts = db.prepare('SELECT * FROM contacts ORDER BY name').all();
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

  function insertContact(contact) {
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
      contact.contact_type,
      contact.name,
      contact.first_name || null,
      contact.last_name || null,
      contact.business_name || null,
      contact.identification_number || null,
      contact.phone || null,
      contact.email || null,
      contact.address || null,
    );

    return result.lastInsertRowid;
  }

  return {
    listContacts() {
      return db.prepare('SELECT * FROM contacts ORDER BY name').all();
    },

    findContactById(id) {
      return db.prepare('SELECT * FROM contacts WHERE id = ?').get(id);
    },

    createContact(contact) {
      const lastInsertRowid = insertContact(contact);

      fuseIndex = null;
      return lastInsertRowid;
    },

    importContacts(contacts) {
      if (!buildDuplicateKeys) {
        throw new Error('No se configuro la deteccion de duplicados.');
      }

      const existingKeys = new Set(
        db.prepare('SELECT * FROM contacts').all()
          .flatMap(buildDuplicateKeys)
      );

      const importAll = db.transaction((rows) => {
        let imported = 0;
        let skipped = 0;

        for (const contact of rows) {
          const keys = buildDuplicateKeys(contact);

          if (keys.some(key => existingKeys.has(key))) {
            skipped += 1;
            continue;
          }

          insertContact(contact);
          for (const key of keys) {
            existingKeys.add(key);
          }
          imported += 1;
        }

        return { imported, skipped };
      });

      const result = importAll(contacts);
      fuseIndex = null;
      return result;
    },

    searchContacts(q) {
      const normalizedQ = normalize(q);
      if (!normalizedQ) return this.listContacts();

      const fuse = fuseIndex ?? buildIndex();
      return fuse.search(normalizedQ).map(r => r.item);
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
        contact_type,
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
