const path = require('path');
const express = require('express');
const { engine } = require('express-handlebars');

const { createConnection } = require('./db/connection');
const { migrate } = require('./db/migrate');
const createContactsRepository = require('./repositories/contactsRepository');
const createContactsController = require('./controllers/contactsController');
const createContactsRoutes = require('./routes/contactsRoutes');
const { avatarColor, avatarInitials } = require('./services/avatarDisplay');
const { createAvatarUpload } = require('./services/avatarFiles');

function createApp(options = {}) {
  const db = options.db || createConnection(options.dbPath);
  migrate(db);

  const app = express();
  const avatarsDir = options.avatarsDir || path.join(__dirname, 'uploads', 'avatars');
  const avatarUpload = createAvatarUpload(avatarsDir);
  const contactsRepository = createContactsRepository(db);
  const contactsController = createContactsController({ contactsRepository, avatarsDir });

  app.engine('handlebars', engine({
    defaultLayout: 'main',
    helpers: {
      avatarColor,
      avatarInitials,
      avatarUrl(filename) {
        return filename ? `/uploads/avatars/${encodeURIComponent(filename)}` : '';
      },
      defaultValue(value) {
        return value || '—';
      },
      formatDate(value) {
        return value ? String(value).slice(0, 10) : '—';
      },
      contactTypeLabel(value) {
        return value === 'company' ? 'Empresa' : 'Persona';
      },
    },
  }));
  app.set('view engine', 'handlebars');
  app.set('views', path.join(__dirname, 'views'));

  app.use('/uploads/avatars', express.static(avatarsDir, { index: false }));
  app.use(express.urlencoded({ extended: false }));
  app.use('/', createContactsRoutes(contactsController, avatarUpload));

  app.use((req, res) => {
    res.status(404).render('error', {
      title: 'Página no encontrada',
      message: 'La página solicitada no existe.',
    });
  });

  app.locals.db = db;
  app.locals.avatarsDir = avatarsDir;

  return app;
}

module.exports = { createApp };
