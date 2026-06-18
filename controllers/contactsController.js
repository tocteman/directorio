const { isValidIdentification } = require('../lib/ecuadorIdentification');

function normalizeContactForm(body) {
  const contactType = body.contact_type === 'company' ? 'company' : 'person';
  return {
    contact_type: contactType,
    identification: String(body.identification || '').trim(),
    first_name: String(body.first_name || '').trim(),
    last_name: String(body.last_name || '').trim(),
    business_name: String(body.business_name || '').trim(),
    phone: String(body.phone || '').trim(),
    email: String(body.email || '').trim(),
  };
}

function validateContact(contact) {
  const errors = [];

  if (contact.contact_type === 'person') {
    if (!contact.first_name) errors.push('Los nombres son obligatorios para personas.');
    if (!contact.last_name) errors.push('Los apellidos son obligatorios para personas.');
  }

  if (contact.contact_type === 'company' && !contact.business_name) {
    errors.push('La razón social es obligatoria para empresas.');
  }

  if (!contact.identification) {
    errors.push('La identificación es obligatoria.');
  } else if (!isValidIdentification(contact.contact_type, contact.identification)) {
    errors.push(contact.contact_type === 'company'
      ? 'El RUC de empresa no es válido.'
      : 'La cédula o RUC de persona no es válido.');
  }

  return errors;
}

function createContactsController({ contactsRepository }) {
  return {
    index(req, res) {
      const contacts = contactsRepository.listContacts();
      res.render('contacts/index', { title: 'Directorio', contacts });
    },

    search(req, res) {
      const q = (req.query.q || '').trim();
      const contacts = q
        ? contactsRepository.searchContacts(q)
        : contactsRepository.listContacts();
      res.render('contacts/search-results', { layout: false, contacts });
    },

    new(req, res) {
      res.render('contacts/new', {
        title: 'Añadir contacto',
        contact: { contact_type: 'person' },
        errors: [],
      });
    },

    create(req, res) {
      const contact = normalizeContactForm(req.body);
      const errors = validateContact(contact);

      if (errors.length > 0) {
        return res.status(422).render('contacts/new', {
          title: 'Añadir contacto',
          contact,
          errors,
        });
      }

      contactsRepository.createContact(contact);
      res.redirect('/');
    },

    show(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return res.status(404).render('error', {
          title: 'Contacto no encontrado',
          message: 'Contacto no encontrado',
        });
      }

      return res.render('contacts/show', { title: contact.name, contact });
    },

    edit(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return res.status(404).render('error', {
          title: 'Contacto no encontrado',
          message: 'Contacto no encontrado',
        });
      }

      return res.render('contacts/edit', { title: 'Editar contacto', contact });
    },

    update(req, res) {
      const existingContact = contactsRepository.findContactById(req.params.id);

      if (!existingContact) {
        return res.status(404).render('error', {
          title: 'Contacto no encontrado',
          message: 'Contacto no encontrado',
        });
      }

      const contact = { ...existingContact, ...normalizeContactForm(req.body) };
      const errors = validateContact(contact);

      if (errors.length > 0) {
        return res.status(422).render('contacts/edit', {
          title: 'Editar contacto',
          contact: { ...contact, id: existingContact.id },
          errors,
        });
      }

      contactsRepository.updateContact(req.params.id, contact);
      res.redirect(`/contacts/${req.params.id}`);
    },
  };
}

module.exports = createContactsController;
