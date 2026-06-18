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

function readRequestBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;

      if (totalBytes > maxBytes) {
        reject(new Error('El archivo supera el limite de 1 MB.'));
        req.destroy();
        return;
      }

      chunks.push(chunk);
    });

    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseMultipartFields(body, contentType) {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!boundaryMatch) {
    throw new Error('No se pudo leer el archivo enviado.');
  }

  const boundary = `--${boundaryMatch[1] || boundaryMatch[2]}`;
  const fields = {};

  body.split(boundary).forEach((part) => {
    const trimmedPart = part.replace(/^\r?\n|\r?\n--$/g, '');
    if (!trimmedPart || trimmedPart === '--') return;

    const separatorIndex = trimmedPart.indexOf('\r\n\r\n');
    if (separatorIndex === -1) return;

    const headers = trimmedPart.slice(0, separatorIndex);
    let value = trimmedPart.slice(separatorIndex + 4);
    value = value.replace(/\r?\n$/, '');

    const nameMatch = headers.match(/name="([^"]+)"/i);
    if (!nameMatch) return;

    fields[nameMatch[1]] = value;
  });

  return fields;
}

async function readImportCsv(req) {
  if (req.body && req.body.csv_text) {
    return req.body.csv_text;
  }

  const contentType = req.headers['content-type'] || '';

  if (contentType.startsWith('multipart/form-data')) {
    const body = await readRequestBody(req, 1024 * 1024);
    const fields = parseMultipartFields(body, contentType);
    return fields.contacts_file || fields.csv_text || '';
  }

  if (contentType.startsWith('text/csv')) {
    return readRequestBody(req, 1024 * 1024);
  }

  return '';
}

function createContactsController({ contactsRepository, contactsImportService }) {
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

    importForm(req, res) {
      return res.render('contacts/import', {
        title: 'Importar contactos',
      });
    },

    async importCreate(req, res) {
      try {
        const csvText = await readImportCsv(req);

        if (!csvText.trim()) {
          return res.status(400).render('contacts/import', {
            title: 'Importar contactos',
            error: 'Selecciona un archivo CSV o pega su contenido.',
          });
        }

        const summary = contactsImportService.importCsv(csvText);
        return res.render('contacts/import', {
          title: 'Importar contactos',
          summary,
        });
      } catch (error) {
        return res.status(400).render('contacts/import', {
          title: 'Importar contactos',
          error: error.message,
        });
      }
    },
  };
}

module.exports = createContactsController;
