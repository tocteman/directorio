const express = require('express');

function createContactsRoutes(contactsController) {
  const router = express.Router();

  router.get('/', contactsController.index);
  router.get('/contacts/new', contactsController.new);
  router.get('/contacts/import', contactsController.importForm);
  router.get('/contacts/search', contactsController.search);
  router.post('/contacts', contactsController.create);
  router.post('/contacts/import', contactsController.importCreate);
  router.get('/contacts/:id', contactsController.show);
  router.get('/contacts/:id/edit', contactsController.edit);
  router.post('/contacts/:id/edit', contactsController.update);

  return router;
}

module.exports = createContactsRoutes;
