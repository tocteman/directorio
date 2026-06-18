const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const Database = require('better-sqlite3');
const request = require('supertest');

const { createApp } = require('../app');
const createContactsRepository = require('../repositories/contactsRepository');
const createContactsImportService = require('../services/contactsImportService');

function createTestApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'directorio-test-'));
  const dbPath = path.join(dir, 'contacts.db');
  const app = createApp({ dbPath });

  return {
    app,
    close() {
      app.locals.db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

function personPayload(overrides = {}) {
  return {
    contact_type: 'person',
    first_name: 'Ada',
    last_name: 'Lovelace',
    identification_number: '1712345675',
    phone: '123',
    email: 'ada@example.com',
    ...overrides,
  };
}

function companyPayload(overrides = {}) {
  return {
    contact_type: 'company',
    business_name: 'Acme Ecuador',
    identification_number: '1790085783001',
    phone: '456',
    email: 'contacto@acme.example',
    ...overrides,
  };
}

test('GET / renders the contacts index with contact type and identification columns', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/');

    assert.equal(response.status, 200);
    assert.match(response.text, /Directorio/);
    assert.match(response.text, /Tipo/);
    assert.match(response.text, /Identificación/);
  } finally {
    close();
  }
});

test('POST /contacts creates a person and shows the type in the index', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload());

    assert.equal(createResponse.status, 302);
    assert.equal(createResponse.headers.location, '/');

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Persona/);
    assert.match(indexResponse.text, /Ada Lovelace/);
    assert.match(indexResponse.text, /1712345675/);
  } finally {
    close();
  }
});

test('POST /contacts creates a company and shows the type in the index', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send(companyPayload());

    assert.equal(createResponse.status, 302);
    assert.equal(createResponse.headers.location, '/');

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Empresa/);
    assert.match(indexResponse.text, /Acme Ecuador/);
    assert.match(indexResponse.text, /1790085783001/);
  } finally {
    close();
  }
});

test('POST /contacts rejects an invalid identification number', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({ identification_number: '1712345670' }));

    assert.equal(createResponse.status, 400);
    assert.match(createResponse.text, /El número de identificación no es válido/);

    const indexResponse = await request(app).get('/');

    assert.doesNotMatch(indexResponse.text, /Ada Lovelace/);
  } finally {
    close();
  }
});

test('GET /contacts/:id renders an existing contact with identification data', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({ first_name: 'Grace', last_name: 'Hopper', identification_number: '1700102039' }));

    const response = await request(app).get('/contacts/1');

    assert.equal(response.status, 200);
    assert.match(response.text, /Grace Hopper/);
    assert.match(response.text, /Persona/);
    assert.match(response.text, /1700102039/);
    assert.match(response.text, /Grace/);
    assert.match(response.text, /Hopper/);
  } finally {
    close();
  }
});

test('GET /contacts/:id/edit renders the edit form', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({ first_name: 'Katherine', last_name: 'Johnson', identification_number: '1804455663' }));

    const response = await request(app).get('/contacts/1/edit');

    assert.equal(response.status, 200);
    assert.match(response.text, /Editar contacto/);
    assert.match(response.text, /Katherine/);
    assert.match(response.text, /Johnson/);
  } finally {
    close();
  }
});

test('POST /contacts/:id/edit updates a contact and redirects to detail', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({ first_name: 'Old', last_name: 'Name' }));

    const updateResponse = await request(app)
      .post('/contacts/1/edit')
      .type('form')
      .send(companyPayload({ business_name: 'Nueva Empresa', identification_number: '1760001040001' }));

    assert.equal(updateResponse.status, 302);
    assert.equal(updateResponse.headers.location, '/contacts/1');

    const detailResponse = await request(app).get('/contacts/1');

    assert.equal(detailResponse.status, 200);
    assert.match(detailResponse.text, /Empresa/);
    assert.match(detailResponse.text, /Nueva Empresa/);
    assert.match(detailResponse.text, /1760001040001/);
  } finally {
    close();
  }
});

test('GET /contacts/:id returns 404 for a missing contact', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/contacts/999');

    assert.equal(response.status, 404);
    assert.match(response.text, /Contacto no encontrado/);
  } finally {
    close();
  }
});

test('GET /contacts/search?q= returns matching contacts', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app).post('/contacts').type('form').send(personPayload());
    await request(app).post('/contacts').type('form').send(companyPayload());

    const response = await request(app).get('/contacts/search?q=ada');

    assert.equal(response.status, 200);
    assert.match(response.text, /Ada Lovelace/);
    assert.doesNotMatch(response.text, /Acme Ecuador/);
  } finally {
    close();
  }
});

test('GET /contacts/search?q= finds contacts by identification number', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app).post('/contacts').type('form').send(personPayload());
    await request(app).post('/contacts').type('form').send(companyPayload());

    const response = await request(app).get('/contacts/search?q=1790085783001');

    assert.equal(response.status, 200);
    assert.match(response.text, /Acme Ecuador/);
    assert.doesNotMatch(response.text, /Ada Lovelace/);
  } finally {
    close();
  }
});

test('GET /contacts/search with an empty query returns all contacts', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app).post('/contacts').type('form').send(personPayload());
    await request(app).post('/contacts').type('form').send(companyPayload());

    const response = await request(app).get('/contacts/search?q=');

    assert.equal(response.status, 200);
    assert.match(response.text, /Ada Lovelace/);
    assert.match(response.text, /Acme Ecuador/);
  } finally {
    close();
  }
});

test('GET /contacts/import renders the import form', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/contacts/import');

    assert.equal(response.status, 200);
    assert.match(response.text, /Importar contactos/);
    assert.match(response.text, /contacts_file/);
  } finally {
    close();
  }
});

test('POST /contacts/import imports local CSV contacts without identification numbers', async () => {
  const { app, close } = createTestApp();
  const csv = [
    'tipo,nombres,apellidos,razon_social,telefono,email,direccion',
    'persona,Ana,Mora,,0991112222,ana@example.com,Quito Norte',
    'empresa,,,Beta S.A.,022222222,ventas@beta.example,Guayaquil Centro',
  ].join('\n');

  try {
    const importResponse = await request(app)
      .post('/contacts/import')
      .attach('contacts_file', Buffer.from(csv), 'contacts.csv');

    assert.equal(importResponse.status, 200);
    assert.match(importResponse.text, /Contactos creados: 2/);
    assert.match(importResponse.text, /Duplicados omitidos: 0/);

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Ana Mora/);
    assert.match(indexResponse.text, /Beta S\.A\./);

    const detailResponse = await request(app).get('/contacts/1');

    assert.equal(detailResponse.status, 200);
    assert.match(detailResponse.text, /Quito Norte/);
  } finally {
    close();
  }
});

test('POST /contacts/import skips duplicate contacts by email', async () => {
  const { app, close } = createTestApp();
  const csv = [
    'tipo,nombres,apellidos,razon_social,telefono,email,direccion',
    'persona,Laura,Perez,,0999999999,ada@example.com,Cuenca',
  ].join('\n');

  try {
    await request(app).post('/contacts').type('form').send(personPayload());

    const importResponse = await request(app)
      .post('/contacts/import')
      .attach('contacts_file', Buffer.from(csv), 'contacts.csv');

    assert.equal(importResponse.status, 200);
    assert.match(importResponse.text, /Contactos creados: 0/);
    assert.match(importResponse.text, /Duplicados omitidos: 1/);

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Ada Lovelace/);
    assert.doesNotMatch(indexResponse.text, /Laura Perez/);
  } finally {
    close();
  }
});

test('POST /contacts/import imports a Google Contacts CSV pasted into the form', async () => {
  const { app, close } = createTestApp();
  const csv = [
    'Name,Given Name,Family Name,E-mail 1 - Value,Phone 1 - Value,Address 1 - Formatted',
    'Linus Torvalds,Linus,Torvalds,linus@example.com,+593 99 111 2222,Loja Centro',
  ].join('\n');

  try {
    const importResponse = await request(app)
      .post('/contacts/import')
      .type('form')
      .send({ csv_text: csv });

    assert.equal(importResponse.status, 200);
    assert.match(importResponse.text, /Contactos creados: 1/);

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Linus Torvalds/);

    const detailResponse = await request(app).get('/contacts/1');

    assert.equal(detailResponse.status, 200);
    assert.match(detailResponse.text, /Loja Centro/);
  } finally {
    close();
  }
});

test('contacts import supports existing databases with Spanish contact type constraints', () => {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      contact_type TEXT NOT NULL DEFAULT 'persona'
        CHECK (contact_type IN ('persona', 'empresa')),
      first_name TEXT,
      last_name TEXT,
      business_name TEXT,
      identification_number TEXT,
      address TEXT
    )
  `);

  try {
    const contactsRepository = createContactsRepository(db);
    const contactsImportService = createContactsImportService({ contactsRepository });
    const csv = [
      'tipo,nombres,apellidos,razon_social,telefono,email,direccion',
      'empresa,,,Gamma S.A.,022222333,ventas@gamma.example,Quito Centro',
      'empresa,,,Gamma S.A.,022222333,ventas@gamma.example,Quito Centro',
    ].join('\n');

    const summary = contactsImportService.importCsv(csv);
    const rows = db.prepare('SELECT contact_type, name FROM contacts').all();

    assert.equal(summary.created, 1);
    assert.equal(summary.skipped, 1);
    assert.deepEqual(rows, [{ contact_type: 'empresa', name: 'Gamma S.A.' }]);
  } finally {
    db.close();
  }
});
