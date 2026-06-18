const Fuse = require('fuse.js');

function normalize(s) {
  if (!s) return '';
  return s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
}

function createContactsRepository(db) {
  let fuseIndex = null;

  function decorateContact(contact) {
    if (!contact) return contact;
    return {
      ...contact,
      type_label: contact.contact_type === 'company' ? 'Empresa' : 'Persona',
    };
  }

  function toDisplayName(contact) {
    if (contact.contact_type === 'company') return contact.business_name.trim();
    return `${contact.first_name.trim()} ${contact.last_name.trim()}`.trim();
  }

  function toStoredContact(contact) {
    const contactType = contact.contact_type === 'company' ? 'company' : 'person';
    const stored = {
      contact_type: contactType,
      identification: String(contact.identification || '').trim(),
      first_name: contactType === 'person' ? String(contact.first_name || '').trim() : null,
      last_name: contactType === 'person' ? String(contact.last_name || '').trim() : null,
      business_name: contactType === 'company' ? String(contact.business_name || '').trim() : null,
      phone: String(contact.phone || '').trim() || null,
      email: String(contact.email || '').trim() || null,
    };
    stored.name = toDisplayName(stored);
    return stored;
  }

  function buildIndex() {
    const contacts = db.prepare('SELECT * FROM contacts ORDER BY name').all().map(decorateContact);
    fuseIndex = new Fuse(contacts, {
      keys: [
        { name: 'name',  getFn: c => normalize(c.name) },
        { name: 'identification', getFn: c => normalize(c.identification) },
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
      return db.prepare('SELECT * FROM contacts ORDER BY name').all().map(decorateContact);
    },

    findContactById(id) {
      return decorateContact(db.prepare('SELECT * FROM contacts WHERE id = ?').get(id));
    },

    createContact(contact) {
      const stored = toStoredContact(contact);
      const result = db.prepare(`
        INSERT INTO contacts (
          name,
          contact_type,
          identification,
          first_name,
          last_name,
          business_name,
          phone,
          email
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        stored.name,
        stored.contact_type,
        stored.identification,
        stored.first_name,
        stored.last_name,
        stored.business_name,
        stored.phone,
        stored.email,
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

    updateContact(id, contact) {
      const stored = toStoredContact(contact);
      const result = db.prepare(`
        UPDATE contacts
        SET name = ?,
            contact_type = ?,
            identification = ?,
            first_name = ?,
            last_name = ?,
            business_name = ?,
            phone = ?,
            email = ?
        WHERE id = ?
      `).run(
        stored.name,
        stored.contact_type,
        stored.identification,
        stored.first_name,
        stored.last_name,
        stored.business_name,
        stored.phone,
        stored.email,
        id,
      );

      fuseIndex = null;
      return result;
    },
  };
}

module.exports = createContactsRepository;
