const { validarIdentificacion } = require('../validators/ecuadorIdentification');
const { decodeCsvBuffer } = require('../services/contactsImporter');
const { parseMultipartFormData } = require('../services/multipartFormData');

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

function buildImportViewModel(result) {
  const invalidRows = result.rows.filter(row => row.action === 'invalid').slice(0, 25);
  const duplicateRows = result.rows
    .filter(row => row.action === 'duplicate' || row.action === 'updated')
    .slice(0, 25);
  const importedRows = result.rows.filter(row => row.action === 'imported').slice(0, 25);

  return {
    ...result,
    invalidRows,
    duplicateRows,
    importedRows,
    hasInvalidRows: invalidRows.length > 0,
    hasDuplicateRows: duplicateRows.length > 0,
    hasImportedRows: importedRows.length > 0,
  };
}

function getUploadedCsv(req) {
  const { files } = parseMultipartFormData(req.body || Buffer.alloc(0), req.headers['content-type']);
  const file = files.find(upload => upload.name === 'contacts_file');

  if (!file || file.buffer.length === 0) {
    throw new Error('Selecciona un archivo CSV.');
  }

  const csvContent = decodeCsvBuffer(file.buffer);

  if (!csvContent.trim()) {
    throw new Error('El archivo CSV esta vacio.');
  }

  return {
    csvContent,
    filename: file.filename,
  };
}

function renderImportError(res, error) {
  return res.status(400).render('contacts/import', {
    title: 'Importar contactos',
    error: error.message,
  });
}

function createContactsController({ contactsRepository, contactsImporter }) {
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

    importForm(req, res) {
      res.render('contacts/import', {
        title: 'Importar contactos',
      });
    },

    previewImport(req, res) {
      try {
        const { csvContent, filename } = getUploadedCsv(req);
        const result = contactsImporter.previewCsv(csvContent);

        return res.render('contacts/import-preview', {
          title: 'Vista previa de importación',
          filename,
          csvContent,
          result: buildImportViewModel(result),
        });
      } catch (error) {
        return renderImportError(res, error);
      }
    },

    confirmImport(req, res) {
      const csvContent = req.body.csv_content || '';

      if (!csvContent.trim()) {
        return renderImportError(res, new Error('No hay contenido CSV para importar.'));
      }

      try {
        const result = contactsImporter.importCsv(csvContent);

        return res.render('contacts/import-result', {
          title: 'Importación completada',
          result: buildImportViewModel(result),
        });
      } catch (error) {
        return renderImportError(res, error);
      }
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
