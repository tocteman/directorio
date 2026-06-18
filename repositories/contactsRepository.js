const Fuse = require('fuse.js');

function normalize(s) {
  if (!s) return '';
  return s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
}

function createContactsRepository(db) {
  let fuseIndex = null;

  function buildIndex() {
    const contacts = db.prepare('SELECT * FROM contacts ORDER BY name').all();
    fuseIndex = new Fuse(contacts, {
      keys: [
        { name: 'name',  getFn: c => normalize(c.name) },
        { name: 'phone', getFn: c => normalize(c.phone) },
        { name: 'email', getFn: c => normalize(c.email) },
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

    createContact({ name, phone, email }) {
      const result = db.prepare(`
        INSERT INTO contacts (name, phone, email)
        VALUES (?, ?, ?)
      `).run(name, phone || null, email || null);

      fuseIndex = null;
      return result.lastInsertRowid;
    },

    searchContacts(q) {
      const normalizedQ = normalize(q);
      if (!normalizedQ) return this.listContacts();

      const fuse = fuseIndex ?? buildIndex();
      return fuse.search(normalizedQ).map(r => r.item);
    },

    updateContact(id, { name, phone, email }) {
      const result = db.prepare(`
        UPDATE contacts
        SET name = ?, phone = ?, email = ?
        WHERE id = ?
      `).run(name, phone || null, email || null, id);

      fuseIndex = null;
      return result;
    },
  };
}

module.exports = createContactsRepository;
