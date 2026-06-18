const Fuse = require('fuse.js');

function normalize(s) {
  if (!s) return '';
  return s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
}

function createContactsRepository(db) {
  return {
    listContacts() {
      return db.prepare('SELECT * FROM contacts ORDER BY name').all();
    },

    findContactById(id) {
      return db.prepare('SELECT * FROM contacts WHERE id = ?').get(id);
    },

    createContact({ name, phone, email }) {
      const result = db.prepare(`
        INSERT INTO contacts (name, phone, email)
        VALUES (?, ?, ?)
      `).run(name, phone || null, email || null);

      return result.lastInsertRowid;
    },

    searchContacts(q) {
      const contacts = db.prepare('SELECT * FROM contacts ORDER BY name').all();
      const normalizedQ = normalize(q);
      if (!normalizedQ) return contacts;

      const shadowed = contacts.map(c => ({
        ...c,
        _name:  normalize(c.name),
        _phone: normalize(c.phone),
        _email: normalize(c.email),
      }));

      const fuse = new Fuse(shadowed, {
        keys: ['_name', '_phone', '_email'],
        threshold: 0.4,
        includeScore: true,
      });

      return fuse.search(normalizedQ).map(r => r.item);
    },

    updateContact(id, { name, phone, email }) {
      return db.prepare(`
        UPDATE contacts
        SET name = ?, phone = ?, email = ?
        WHERE id = ?
      `).run(name, phone || null, email || null, id);
    },
  };
}

module.exports = createContactsRepository;
