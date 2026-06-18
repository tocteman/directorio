'use strict';

const { validateIdentification } = require('../lib/identification');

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
      res.render('contacts/new', { title: 'Añadir contacto' });
    },

    create(req, res) {
      const { name, phone, email, type, identification } = req.body;
      const contactType = type === 'empresa' ? 'empresa' : 'persona';

      if (!validateIdentification(contactType, identification)) {
        return res.status(422).render('contacts/new', {
          title: 'Añadir contacto',
          error: `La identificación ingresada no es válida para ${contactType === 'empresa' ? 'empresa (RUC)' : 'persona (cédula)'}.`,
          values: { name, phone, email, type: contactType, identification },
        });
      }

      contactsRepository.createContact({ name, phone, email, type: contactType, identification });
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
      const { name, phone, email, type, identification } = req.body;
      const contactType = type === 'empresa' ? 'empresa' : 'persona';

      if (!validateIdentification(contactType, identification)) {
        const contact = contactsRepository.findContactById(req.params.id);
        return res.status(422).render('contacts/edit', {
          title: 'Editar contacto',
          error: `La identificación ingresada no es válida para ${contactType === 'empresa' ? 'empresa (RUC)' : 'persona (cédula)'}.`,
          contact: { ...contact, name, phone, email, type: contactType, identification },
        });
      }

      contactsRepository.updateContact(req.params.id, { name, phone, email, type: contactType, identification });
      res.redirect(`/contacts/${req.params.id}`);
    },
  };
}

module.exports = createContactsController;
