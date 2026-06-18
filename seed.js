const { createConnection } = require('./db/connection');
const { migrate } = require('./db/migrate');
const createContactsRepository = require('./repositories/contactsRepository');

const contacts = [
  {
    contact_type: 'person',
    name: 'Ada Lovelace',
    first_name: 'Ada',
    last_name: 'Lovelace',
    business_name: null,
    identification_number: '1712345675',
    phone: '099-123-4501',
    email: 'ada@example.com',
    address: 'Av. Ciencia 123',
  },
  {
    contact_type: 'person',
    name: 'Grace Hopper',
    first_name: 'Grace',
    last_name: 'Hopper',
    business_name: null,
    identification_number: '1700102039',
    phone: '098-234-5612',
    email: 'grace@example.com',
    address: 'Puerto de Guayaquil',
  },
  {
    contact_type: 'company',
    name: 'Acme Ecuador',
    first_name: null,
    last_name: null,
    business_name: 'Acme Ecuador',
    identification_number: '1790085783001',
    phone: '097-345-6723',
    email: 'contacto@acme.example',
    address: 'Av. Amazonas y Colon',
  },
  {
    contact_type: 'company',
    name: 'Entidad Publica Ecuador',
    first_name: null,
    last_name: null,
    business_name: 'Entidad Publica Ecuador',
    identification_number: '1760001040001',
    phone: '099-456-7834',
    email: 'info@entidad.example',
    address: 'Centro historico',
  },
];

const db = createConnection();
migrate(db);

const contactsRepository = createContactsRepository(db);

const insertAll = db.transaction((rows) => {
  for (const contact of rows) {
    contactsRepository.createContact(contact);
  }
});

insertAll(contacts);
db.close();
console.log(`${contacts.length} contactos insertados.`);
