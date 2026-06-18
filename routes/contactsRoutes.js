const express = require('express');

function createContactsRoutes(contactsController) {
  const router = express.Router();
  const multipartCsv = express.raw({ type: 'multipart/form-data', limit: '5mb' });

  router.get('/', contactsController.index);
  router.get('/contacts/import', contactsController.importForm);
  router.post('/contacts/import/preview', multipartCsv, contactsController.previewImport);
  router.post('/contacts/import', contactsController.confirmImport);
  router.get('/contacts/new', contactsController.new);
  router.get('/contacts/search', contactsController.search);
  router.post('/contacts', contactsController.create);
  router.get('/contacts/:id', contactsController.show);
  router.get('/contacts/:id/edit', contactsController.edit);
  router.post('/contacts/:id/edit', contactsController.update);

  return router;
}

module.exports = createContactsRoutes;
