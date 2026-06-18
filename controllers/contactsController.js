const fs = require('fs');
const path = require('path');

const { avatarSvg } = require('../helpers/avatar');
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

function avatarFieldsFromFile(file) {
  if (!file) {
    return {
      avatar_path: null,
      avatar_mime_type: null,
    };
  }

  return {
    avatar_path: file.filename,
    avatar_mime_type: file.mimetype,
  };
}

function removeAvatarFile(avatarUploadDir, avatarPath) {
  if (!avatarPath) return;

  const resolvedUploadDir = path.resolve(avatarUploadDir);
  const resolvedAvatarPath = path.resolve(resolvedUploadDir, avatarPath);

  if (!resolvedAvatarPath.startsWith(`${resolvedUploadDir}${path.sep}`)) return;

  fs.rm(resolvedAvatarPath, { force: true }, () => {});
}

function renderAvatarFallback(res, contact) {
  res.type('image/svg+xml');
  res.set('Cache-Control', 'public, max-age=3600');
  return res.send(avatarSvg(contact));
}

function renderNotFound(res) {
  return res.status(404).render('error', {
    title: 'Contacto no encontrado',
    message: 'Contacto no encontrado',
  });
}

function createContactsController({ avatarUploadDir, contactsRepository }) {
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
      const error = req.avatarUploadError || validateContactForm(form);

      if (error) {
        removeAvatarFile(avatarUploadDir, req.file && req.file.filename);
        return res.status(400).render('contacts/new', {
          title: 'Añadir contacto',
          error,
          form: withFormState(form),
        });
      }

      contactsRepository.createContact({
        ...toContactRecord(form),
        ...avatarFieldsFromFile(req.file),
      });
      return res.redirect('/');
    },

    avatar(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return res.status(404).send('Contacto no encontrado');
      }

      if (!contact.avatar_path || !contact.avatar_mime_type) {
        return renderAvatarFallback(res, contact);
      }

      const resolvedUploadDir = path.resolve(avatarUploadDir);
      const resolvedAvatarPath = path.resolve(resolvedUploadDir, contact.avatar_path);

      if (
        !resolvedAvatarPath.startsWith(`${resolvedUploadDir}${path.sep}`) ||
        !fs.existsSync(resolvedAvatarPath)
      ) {
        return renderAvatarFallback(res, contact);
      }

      res.type(contact.avatar_mime_type);
      res.set('Cache-Control', 'public, max-age=3600');
      return res.sendFile(resolvedAvatarPath);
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
      const error = req.avatarUploadError || validateContactForm(form);

      if (error) {
        removeAvatarFile(avatarUploadDir, req.file && req.file.filename);
        return res.status(400).render('contacts/edit', {
          title: 'Editar contacto',
          contact,
          error,
          form: withFormState(form),
        });
      }

      const avatarFields = req.file
        ? avatarFieldsFromFile(req.file)
        : {
            avatar_path: contact.avatar_path,
            avatar_mime_type: contact.avatar_mime_type,
          };

      contactsRepository.updateContact(req.params.id, {
        ...toContactRecord(form),
        ...avatarFields,
      });

      if (req.file) {
        removeAvatarFile(avatarUploadDir, contact.avatar_path);
      }

      return res.redirect(`/contacts/${req.params.id}`);
    },
  };
}

module.exports = createContactsController;
