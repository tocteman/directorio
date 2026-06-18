const { validarIdentificacion } = require('../validators/identificationValidator');

function trimValue(value) {
  return String(value || '').trim();
}

function buildContactFromBody(body) {
  const contactType = trimValue(body.contact_type || 'persona');
  const firstName = trimValue(body.first_name);
  const lastName = trimValue(body.last_name);
  const businessName = trimValue(body.business_name);
  const name = contactType === 'empresa'
    ? businessName
    : [firstName, lastName].filter(Boolean).join(' ');

  return {
    name,
    contact_type: contactType,
    first_name: firstName,
    last_name: lastName,
    business_name: businessName,
    identification_number: trimValue(body.identification_number),
    phone: trimValue(body.phone),
    email: trimValue(body.email),
  };
}

function validateContact(contact) {
  const errors = [];

  if (!['persona', 'empresa'].includes(contact.contact_type)) {
    errors.push('Selecciona si el contacto es persona o empresa.');
  }

  if (contact.contact_type === 'persona') {
    if (!contact.first_name) errors.push('Ingresa los nombres de la persona.');
    if (!contact.last_name) errors.push('Ingresa los apellidos de la persona.');
  }

  if (contact.contact_type === 'empresa' && !contact.business_name) {
    errors.push('Ingresa la razon social de la empresa.');
  }

  if (!contact.identification_number) {
    errors.push('Ingresa el numero de identificacion.');
  } else if (!validarIdentificacion(contact.contact_type, contact.identification_number)) {
    errors.push('Ingresa un numero de identificacion valido para el tipo de contacto.');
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
        title: 'Agregar contacto',
        contact: { contact_type: 'persona' },
      });
    },

    create(req, res) {
      const contact = buildContactFromBody(req.body);
      const errors = validateContact(contact);

      if (errors.length > 0) {
        return res.status(422).render('contacts/new', {
          title: 'Agregar contacto',
          contact,
          errors,
        });
      }

      contactsRepository.createContact(contact);
      return res.redirect('/');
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
      const currentContact = contactsRepository.findContactById(req.params.id);

      if (!currentContact) {
        return res.status(404).render('error', {
          title: 'Contacto no encontrado',
          message: 'Contacto no encontrado',
        });
      }

      const contact = {
        ...currentContact,
        ...buildContactFromBody(req.body),
      };
      const errors = validateContact(contact);

      if (errors.length > 0) {
        return res.status(422).render('contacts/edit', {
          title: 'Editar contacto',
          contact,
          errors,
        });
      }

      contactsRepository.updateContact(req.params.id, contact);
      return res.redirect(`/contacts/${req.params.id}`);
    },
  };
}

module.exports = createContactsController;
