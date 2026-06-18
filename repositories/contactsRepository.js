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
        { name: 'identification_number', getFn: c => normalize(c.identification_number) },
        { name: 'first_name', getFn: c => normalize(c.first_name) },
        { name: 'last_name', getFn: c => normalize(c.last_name) },
        { name: 'business_name', getFn: c => normalize(c.business_name) },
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

    createContact({
      contact_type,
      name,
      first_name,
      last_name,
      business_name,
      identification_number,
      phone,
      email,
      avatar_filename,
      avatar_mime_type,
    }) {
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
          avatar_filename,
          avatar_mime_type
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        contact_type,
        name,
        first_name || null,
        last_name || null,
        business_name || null,
        identification_number,
        phone || null,
        email || null,
        avatar_filename || null,
        avatar_mime_type || null,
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
      contact_type,
      name,
      first_name,
      last_name,
      business_name,
      identification_number,
      phone,
      email,
      avatar_filename,
      avatar_mime_type,
    }) {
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
            avatar_filename = ?,
            avatar_mime_type = ?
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
        avatar_filename || null,
        avatar_mime_type || null,
        id,
      );

      fuseIndex = null;
      return result;
    },
  };
}

module.exports = createContactsRepository;
