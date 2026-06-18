const { parseContactsCsv } = require('../services/contactImportService');
const { validarIdentificacion } = require('../validators/ecuadorIdentification');

const contactTypes = new Set(['person', 'company']);

function buildContactForm(values = {}) {
  return {
    contact_type: values.contact_type || 'person',
    first_name: (values.first_name || '').trim(),
    last_name: (values.last_name || '').trim(),
    business_name: (values.business_name || '').trim(),
    identification_number: (values.identification_number || '').trim(),
    phone: (values.phone || '').trim(),
    email: (values.email || '').trim(),
    address: (values.address || '').trim(),
  };
}

function withFormState(form) {
  return {
    ...form,
    isPerson: form.contact_type !== 'company',
    isCompany: form.contact_type === 'company',
  };
}

function validateContactForm(form) {
  if (!contactTypes.has(form.contact_type)) {
    return 'Selecciona un tipo de contacto válido.';
  }

  if (form.contact_type === 'person' && (!form.first_name || !form.last_name)) {
    return 'Ingresa nombres y apellidos.';
  }

  if (form.contact_type === 'company' && !form.business_name) {
    return 'Ingresa la razón social.';
  }

  if (!form.identification_number) {
    return 'Ingresa el número de identificación.';
  }

  if (!validarIdentificacion(form.contact_type, form.identification_number)) {
    return 'El número de identificación no es válido.';
  }

  return null;
}

function toContactRecord(form) {
  const name = form.contact_type === 'company'
    ? form.business_name
    : `${form.first_name} ${form.last_name}`;

  return {
    ...form,
    name,
  };
}

function renderNotFound(res) {
  return res.status(404).render('error', {
    title: 'Contacto no encontrado',
    message: 'Contacto no encontrado',
  });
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

    importNew(req, res) {
      res.render('contacts/import', { title: 'Importar contactos' });
    },

    importCreate(req, res) {
      if (!req.file) {
        return res.status(400).render('contacts/import', {
          title: 'Importar contactos',
          error: 'Selecciona un archivo CSV.',
        });
      }

      try {
        const contacts = parseContactsCsv(req.file.buffer.toString('utf8'));
        const result = contactsRepository.importContacts(contacts);

        return res.render('contacts/import', {
          title: 'Importar contactos',
          result: {
            total: contacts.length,
            imported: result.imported,
            skipped: result.skipped,
          },
        });
      } catch (error) {
        return res.status(400).render('contacts/import', {
          title: 'Importar contactos',
          error: error.message,
        });
      }
    },

    new(req, res) {
      res.render('contacts/new', {
        title: 'Añadir contacto',
        form: withFormState(buildContactForm()),
      });
    },

    create(req, res) {
      const form = buildContactForm(req.body);
      const error = validateContactForm(form);

      if (error) {
        return res.status(400).render('contacts/new', {
          title: 'Añadir contacto',
          error,
          form: withFormState(form),
        });
      }

      contactsRepository.createContact(toContactRecord(form));
      return res.redirect('/');
    },

    show(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return renderNotFound(res);
      }

      return res.render('contacts/show', { title: contact.name, contact });
    },

    edit(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return renderNotFound(res);
      }

      return res.render('contacts/edit', {
        title: 'Editar contacto',
        contact,
        form: withFormState(buildContactForm(contact)),
      });
    },

    update(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return renderNotFound(res);
      }

      const form = buildContactForm(req.body);
      const error = validateContactForm(form);

      if (error) {
        return res.status(400).render('contacts/edit', {
          title: 'Editar contacto',
          contact,
          error,
          form: withFormState(form),
        });
      }

      contactsRepository.updateContact(req.params.id, toContactRecord(form));
      return res.redirect(`/contacts/${req.params.id}`);
    },
  };
}

module.exports = createContactsController;
