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

function person(overrides = {}) {
  return {
    contact_type: 'persona',
    first_name: 'Ada',
    last_name: 'Lovelace',
    identification_number: '1712345675',
    phone: '123',
    email: 'ada@example.com',
    ...overrides,
  };
}

function company(overrides = {}) {
  return {
    contact_type: 'empresa',
    business_name: 'Acme S.A.',
    identification_number: '1790085783001',
    phone: '555',
    email: 'info@acme.example',
    ...overrides,
  };
}

test('GET / renders the contacts index', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/');

    assert.equal(response.status, 200);
    assert.match(response.text, /Directorio/);
    assert.match(response.text, /Agregar contacto/);
  } finally {
    close();
  }
});

test('POST /contacts creates a person contact and redirects to the index', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send(person());

    assert.equal(createResponse.status, 302);
    assert.equal(createResponse.headers.location, '/');

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Ada Lovelace/);
    assert.match(indexResponse.text, /Persona/);
    assert.match(indexResponse.text, /1712345675/);
    assert.match(indexResponse.text, /ada@example.com/);
  } finally {
    close();
  }
});

test('POST /contacts creates a company contact visible as company in the index', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send(company());

    assert.equal(createResponse.status, 302);
    assert.equal(createResponse.headers.location, '/');

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Acme S\.A\./);
    assert.match(indexResponse.text, /Empresa/);
    assert.match(indexResponse.text, /1790085783001/);
  } finally {
    close();
  }
});

test('POST /contacts rejects an invalid identification number', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app)
      .post('/contacts')
      .type('form')
      .send(person({ identification_number: '1712345670' }));

    assert.equal(response.status, 422);
    assert.match(response.text, /identificacion valido/);

    const indexResponse = await request(app).get('/');
    assert.doesNotMatch(indexResponse.text, /Ada Lovelace/);
  } finally {
    close();
  }
});

test('POST /contacts rejects a natural person RUC for a company', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app)
      .post('/contacts')
      .type('form')
      .send(company({ identification_number: '1712345675001' }));

    assert.equal(response.status, 422);
    assert.match(response.text, /identificacion valido/);
  } finally {
    close();
  }
});

test('GET /contacts/:id renders an existing contact', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send(person({
        first_name: 'Grace',
        last_name: 'Hopper',
        identification_number: '1700102039',
        phone: '456',
        email: 'grace@example.com',
      }));

    const response = await request(app).get('/contacts/1');

    assert.equal(response.status, 200);
    assert.match(response.text, /Grace Hopper/);
    assert.match(response.text, /Persona/);
    assert.match(response.text, /1700102039/);
    assert.match(response.text, /456/);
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
      .send(person({
        first_name: 'Katherine',
        last_name: 'Johnson',
        identification_number: '1804455663',
        phone: '789',
        email: 'kat@example.com',
      }));

    const response = await request(app).get('/contacts/1/edit');

    assert.equal(response.status, 200);
    assert.match(response.text, /Editar contacto/);
    assert.match(response.text, /Katherine/);
    assert.match(response.text, /1804455663/);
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
      .send(person({
        first_name: 'Old',
        last_name: 'Name',
        identification_number: '0109988774',
        phone: '111',
        email: 'old@example.com',
      }));

    const updateResponse = await request(app)
      .post('/contacts/1/edit')
      .type('form')
      .send(person({
        first_name: 'New',
        last_name: 'Name',
        identification_number: '2212345678',
        phone: '222',
        email: 'new@example.com',
      }));

    assert.equal(updateResponse.status, 302);
    assert.equal(updateResponse.headers.location, '/contacts/1');

    const detailResponse = await request(app).get('/contacts/1');

    assert.equal(detailResponse.status, 200);
    assert.match(detailResponse.text, /New Name/);
    assert.match(detailResponse.text, /2212345678/);
    assert.match(detailResponse.text, /new@example.com/);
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

test('GET /contacts/search?q= returns a matching contact', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app).post('/contacts').type('form').send(person());
    await request(app).post('/contacts').type('form').send(person({
      first_name: 'Grace',
      last_name: 'Hopper',
      identification_number: '1700102039',
      phone: '456',
      email: 'grace@example.com',
    }));

    const res = await request(app).get('/contacts/search?q=ada');

    assert.equal(res.status, 200);
    assert.match(res.text, /Ada Lovelace/);
  } finally {
    close();
  }
});

test('GET /contacts/search?q= excludes contacts that do not match', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app).post('/contacts').type('form').send(person());
    await request(app).post('/contacts').type('form').send(person({
      first_name: 'Grace',
      last_name: 'Hopper',
      identification_number: '1700102039',
      phone: '456',
      email: 'grace@example.com',
    }));

    const res = await request(app).get('/contacts/search?q=ada');

    assert.equal(res.status, 200);
    assert.doesNotMatch(res.text, /Grace Hopper/);
  } finally {
    close();
  }
});

test('GET /contacts/search?q= finds names with accents without typing the accent', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app).post('/contacts').type('form').send(person({
      first_name: 'Andr\u00e9s',
      last_name: 'Garc\u00eda',
      identification_number: '0500123492',
      phone: '789',
      email: 'andres@example.com',
    }));

    const res = await request(app).get('/contacts/search?q=andres');

    assert.equal(res.status, 200);
    assert.match(res.text, /andres@example.com/);
  } finally {
    close();
  }
});

test('GET /contacts/search with empty q returns all contacts', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app).post('/contacts').type('form').send(person());
    await request(app).post('/contacts').type('form').send(person({
      first_name: 'Grace',
      last_name: 'Hopper',
      identification_number: '1700102039',
      phone: '456',
      email: 'grace@example.com',
    }));

    const res = await request(app).get('/contacts/search?q=');

    assert.equal(res.status, 200);
    assert.match(res.text, /Ada Lovelace/);
    assert.match(res.text, /Grace Hopper/);
  } finally {
    close();
  }
});
