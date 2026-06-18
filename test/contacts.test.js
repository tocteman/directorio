const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const request = require('supertest');

const { createApp } = require('../app');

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
    address: 'Calle Analitica 123',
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
    address: 'Av. Empresa 456',
    ...overrides,
  };
}

function importCsv(requestAgent, csvContent) {
  return requestAgent
    .post('/contacts/import')
    .type('form')
    .send({ csv_content: csvContent });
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

test('GET /contacts/import renders the CSV import form', async () => {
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

test('POST /contacts/import/preview analyzes an uploaded CSV without saving contacts', async () => {
  const { app, close } = createTestApp();
  const csv = [
    'tipo,nombres,apellidos,razon_social,telefono,email,direccion',
    'persona,Ana,Lopez,,+593 99 111 2222,ana@example.com,Calle 1',
  ].join('\n');

  try {
    const response = await request(app)
      .post('/contacts/import/preview')
      .attach('contacts_file', Buffer.from(csv), {
        filename: 'contactos.csv',
        contentType: 'text/csv',
      });

    assert.equal(response.status, 200);
    assert.match(response.text, /Se crearán/);
    assert.match(response.text, /Confirmar importación/);

    const { total } = app.locals.db.prepare('SELECT COUNT(*) AS total FROM contacts').get();
    assert.equal(total, 0);
  } finally {
    close();
  }
});

test('POST /contacts/import imports CSV contacts with address data', async () => {
  const { app, close } = createTestApp();
  const csv = [
    'tipo,nombres,apellidos,razon_social,telefono,email,direccion',
    'persona,Ana,Lopez,,+593 99 111 2222,ana@example.com,Calle 1',
    'empresa,,,ACME Ecuador,(02) 2456789,info@acme.example,Av. Empresa 2',
  ].join('\n');

  try {
    const response = await importCsv(request(app), csv);

    assert.equal(response.status, 200);
    assert.match(response.text, /Importados/);

    const contacts = app.locals.db.prepare('SELECT * FROM contacts ORDER BY name').all();
    assert.equal(contacts.length, 2);
    assert.equal(contacts[0].name, 'ACME Ecuador');
    assert.equal(contacts[0].address, 'Av. Empresa 2');
    assert.equal(contacts[1].name, 'Ana Lopez');
    assert.equal(contacts[1].phone, '+593 99 111 2222');
    assert.equal(contacts[1].address, 'Calle 1');
  } finally {
    close();
  }
});

test('POST /contacts/import does not duplicate contacts when the same CSV is imported twice', async () => {
  const { app, close } = createTestApp();
  const csv = [
    'tipo,nombres,apellidos,razon_social,telefono,email,direccion',
    'persona,Ana,Lopez,,0991112222,ana@example.com,Calle 1',
    'empresa,,,ACME Ecuador,022456789,info@acme.example,Av. Empresa 2',
  ].join('\n');

  try {
    await importCsv(request(app), csv);
    const firstCount = app.locals.db.prepare('SELECT COUNT(*) AS total FROM contacts').get().total;

    const response = await importCsv(request(app), csv);
    const secondCount = app.locals.db.prepare('SELECT COUNT(*) AS total FROM contacts').get().total;

    assert.equal(response.status, 200);
    assert.equal(firstCount, 2);
    assert.equal(secondCount, 2);
    assert.match(response.text, /Duplicados/);
  } finally {
    close();
  }
});

test('POST /contacts/import completes missing address data on duplicate contacts', async () => {
  const { app, close } = createTestApp();
  const csv = [
    'tipo,nombres,apellidos,razon_social,telefono,email,direccion',
    'persona,Ada,Lovelace,,123,ada@example.com,Nueva direccion importada',
  ].join('\n');

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({ address: '' }));

    const response = await importCsv(request(app), csv);
    const contact = app.locals.db.prepare('SELECT * FROM contacts WHERE email = ?').get('ada@example.com');

    assert.equal(response.status, 200);
    assert.equal(contact.address, 'Nueva direccion importada');
    assert.equal(app.locals.db.prepare('SELECT COUNT(*) AS total FROM contacts').get().total, 1);
  } finally {
    close();
  }
});

test('POST /contacts/import accepts a Google Contacts CSV export', async () => {
  const { app, close } = createTestApp();
  const csv = [
    'Name,Given Name,Family Name,E-mail 1 - Value,Phone 1 - Value,Organization 1 - Name,Address 1 - Formatted',
    'Carla Ruiz,Carla,Ruiz,carla@example.com,+593 98 111 2222,,Calle Google',
    'Google Ecuador,,,ventas@google.example,022345678,Google Ecuador,Av. Naciones Unidas',
  ].join('\n');

  try {
    const response = await importCsv(request(app), csv);

    assert.equal(response.status, 200);

    const person = app.locals.db.prepare('SELECT * FROM contacts WHERE email = ?').get('carla@example.com');
    const company = app.locals.db.prepare('SELECT * FROM contacts WHERE email = ?').get('ventas@google.example');

    assert.equal(person.contact_type, 'person');
    assert.equal(person.name, 'Carla Ruiz');
    assert.equal(person.address, 'Calle Google');
    assert.equal(company.contact_type, 'company');
    assert.equal(company.business_name, 'Google Ecuador');
    assert.equal(company.address, 'Av. Naciones Unidas');
  } finally {
    close();
  }
});

test('POST /contacts/import reports invalid rows and keeps importing valid rows', async () => {
  const { app, close } = createTestApp();
  const csv = [
    'tipo,nombres,apellidos,identificacion,telefono,email,direccion',
    'persona,Ada,Lovelace,1712345670,123,ada@example.com,Calle invalida',
    'persona,Grace,Hopper,,456,grace@example.com,Calle valida',
  ].join('\n');

  try {
    const response = await importCsv(request(app), csv);
    const contacts = app.locals.db.prepare('SELECT * FROM contacts').all();

    assert.equal(response.status, 200);
    assert.match(response.text, /Identificación inválida/);
    assert.equal(contacts.length, 1);
    assert.equal(contacts[0].name, 'Grace Hopper');
    assert.equal(contacts[0].address, 'Calle valida');
  } finally {
    close();
  }
});

test('POST /contacts/import can load the provided legacy CSV fixture', async () => {
  const { app, close } = createTestApp();
  const csv = fs.readFileSync(path.join(__dirname, '..', 'exercises', 'contactos.csv'), 'utf8');

  try {
    const response = await importCsv(request(app), csv);
    const contact = app.locals.db.prepare('SELECT * FROM contacts WHERE email = ?').get('jperez@gmail.com');

    assert.equal(response.status, 200);
    assert.match(response.text, /Filas leídas/);
    assert.equal(contact.name, 'Juan Carlos Pérez Moncayo');
    assert.equal(contact.address, 'Av. Amazonas N34-120 y Atahualpa');
  } finally {
    close();
  }
});
