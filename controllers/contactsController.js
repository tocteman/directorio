const { validarIdentificacion } = require('../validators/ecuadorIdentification');
const { processAvatarFile } = require('../validators/avatarUpload');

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

    new(req, res) {
      res.render('contacts/new', {
        title: 'Añadir contacto',
        form: withFormState(buildContactForm()),
      });
    },

    async create(req, res) {
      const form = buildContactForm(req.body);
      const formError = req.avatarUploadError || validateContactForm(form);

      if (formError) {
        return res.status(400).render('contacts/new', {
          title: 'Añadir contacto',
          error: formError,
          form: withFormState(form),
        });
      }

      const avatarResult = await processAvatarFile(req.file);

      if (avatarResult.error) {
        return res.status(400).render('contacts/new', {
          title: 'Añadir contacto',
          error: avatarResult.error,
          form: withFormState(form),
        });
      }

      contactsRepository.createContact({
        ...toContactRecord(form),
        ...avatarResult.avatar,
      });
      return res.redirect('/');
    },

    avatar(req, res) {
      const avatar = contactsRepository.findContactAvatarById(req.params.id);

      if (!avatar || !avatar.avatar_data || !avatar.avatar_mime_type) {
        return res.status(404).end();
      }

      res.type(avatar.avatar_mime_type);
      res.set('Cache-Control', 'private, max-age=3600');
      return res.send(avatar.avatar_data);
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

    async update(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return renderNotFound(res);
      }

      const form = buildContactForm(req.body);
      const formError = req.avatarUploadError || validateContactForm(form);

      if (formError) {
        return res.status(400).render('contacts/edit', {
          title: 'Editar contacto',
          contact,
          error: formError,
          form: withFormState(form),
        });
      }

      const avatarResult = await processAvatarFile(req.file);

      if (avatarResult.error) {
        return res.status(400).render('contacts/edit', {
          title: 'Editar contacto',
          contact,
          error: avatarResult.error,
          form: withFormState(form),
        });
      }

      contactsRepository.updateContact(req.params.id, toContactRecord(form));
      if (req.file) {
        contactsRepository.updateContactAvatar(req.params.id, avatarResult.avatar);
      }

      return res.redirect(`/contacts/${req.params.id}`);
    },
  };
}

module.exports = createContactsController;
