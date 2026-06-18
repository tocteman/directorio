const { validarIdentificacion } = require('../validators/ecuadorIdentification');
const {
  avatarMetadata,
  removeAvatarFile,
  validateAvatarFile,
} = require('../services/avatarFiles');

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

function cleanupUploadedAvatar(file, avatarsDir) {
  if (file) {
    removeAvatarFile(avatarsDir, file.filename);
  }
}

function validateAvatarRequest(req, avatarsDir) {
  if (req.avatarUploadError) {
    cleanupUploadedAvatar(req.file, avatarsDir);
    return req.avatarUploadError;
  }

  const avatarError = validateAvatarFile(req.file);

  if (avatarError) {
    cleanupUploadedAvatar(req.file, avatarsDir);
    return avatarError;
  }

  return null;
}

function renderNotFound(res) {
  return res.status(404).render('error', {
    title: 'Contacto no encontrado',
    message: 'Contacto no encontrado',
  });
}

function createContactsController({ contactsRepository, avatarsDir }) {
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

    create(req, res) {
      const form = buildContactForm(req.body);
      const avatarError = validateAvatarRequest(req, avatarsDir);
      const formError = validateContactForm(form);
      const error = avatarError || formError;

      if (error) {
        if (!avatarError) {
          cleanupUploadedAvatar(req.file, avatarsDir);
        }

        return res.status(400).render('contacts/new', {
          title: 'Añadir contacto',
          error,
          form: withFormState(form),
        });
      }

      contactsRepository.createContact({
        ...toContactRecord(form),
        ...avatarMetadata(req.file),
      });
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
      const avatarError = validateAvatarRequest(req, avatarsDir);
      const formError = validateContactForm(form);
      const error = avatarError || formError;

      if (error) {
        if (!avatarError) {
          cleanupUploadedAvatar(req.file, avatarsDir);
        }

        return res.status(400).render('contacts/edit', {
          title: 'Editar contacto',
          contact,
          error,
          form: withFormState(form),
        });
      }

      const shouldRemoveAvatar = req.body.remove_avatar === '1';
      const currentAvatar = {
        avatar_filename: contact.avatar_filename,
        avatar_mime_type: contact.avatar_mime_type,
      };
      const nextAvatar = req.file
        ? avatarMetadata(req.file)
        : shouldRemoveAvatar
          ? { avatar_filename: null, avatar_mime_type: null }
          : currentAvatar;
      const replacedAvatar = nextAvatar.avatar_filename !== contact.avatar_filename
        ? contact.avatar_filename
        : null;

      contactsRepository.updateContact(req.params.id, {
        ...toContactRecord(form),
        ...nextAvatar,
      });

      removeAvatarFile(avatarsDir, replacedAvatar);
      return res.redirect(`/contacts/${req.params.id}`);
    },
  };
}

module.exports = createContactsController;
