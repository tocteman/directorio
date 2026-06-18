const { createConnection } = require('./db/connection');
const { migrate } = require('./db/migrate');
const createContactsRepository = require('./repositories/contactsRepository');

const rawContacts = [
  { name: 'Alejandro Mora',      phone: '099-123-4501', email: 'alejandro.mora@email.com' },
  { name: 'Valeria Suárez',      phone: '098-234-5612', email: 'valeria.suarez@email.com' },
  { name: 'Diego Herrera',       phone: '097-345-6723', email: 'diego.herrera@email.com' },
  { name: 'Camila Torres',       phone: '099-456-7834', email: 'camila.torres@email.com' },
  { name: 'Sebastián Vega',      phone: '098-567-8945', email: 'sebastian.vega@email.com' },
  { name: 'Lucía Mendoza',       phone: '097-678-9056', email: 'lucia.mendoza@email.com' },
  { name: 'Andrés Castillo',     phone: '099-789-0167', email: 'andres.castillo@email.com' },
  { name: 'Isabella Romero',     phone: '098-890-1278', email: 'isabella.romero@email.com' },
  { name: 'Mateo Jiménez',       phone: '097-901-2389', email: 'mateo.jimenez@email.com' },
  { name: 'Gabriela Flores',     phone: '099-012-3490', email: 'gabriela.flores@email.com' },
  { name: 'Felipe Guerrero',     phone: '098-123-4501', email: 'felipe.guerrero@email.com' },
  { name: 'Natalia Vargas',      phone: '097-234-5612', email: 'natalia.vargas@email.com' },
  { name: 'Rodrigo Palacios',    phone: '099-345-6723', email: 'rodrigo.palacios@email.com' },
  { name: 'Sofía Navarro',       phone: '098-456-7834', email: 'sofia.navarro@email.com' },
  { name: 'Cristian Lozano',     phone: '097-567-8945', email: 'cristian.lozano@email.com' },
  { name: 'Daniela Ramos',       phone: '099-678-9056', email: 'daniela.ramos@email.com' },
  { name: 'Pablo Espinoza',      phone: '098-789-0167', email: 'pablo.espinoza@email.com' },
  { name: 'Andrea Salazar',      phone: '097-890-1278', email: 'andrea.salazar@email.com' },
  { name: 'Jorge Medina',        phone: '099-901-2389', email: 'jorge.medina@email.com' },
  { name: 'Carolina Paredes',    phone: '098-012-3490', email: 'carolina.paredes@email.com' },
  { name: 'Tomás Aguirre',       phone: '097-123-4501', email: 'tomas.aguirre@email.com' },
  { name: 'Paola Ortega',        phone: '099-234-5612', email: 'paola.ortega@email.com' },
  { name: 'Esteban Cárdenas',    phone: '098-345-6723', email: 'esteban.cardenas@email.com' },
  { name: 'Mariana Benítez',     phone: '097-456-7834', email: 'mariana.benitez@email.com' },
  { name: 'Nicolás Delgado',     phone: '099-567-8945', email: 'nicolas.delgado@email.com' },
  { name: 'Fernanda Ríos',       phone: '098-678-9056', email: 'fernanda.rios@email.com' },
  { name: 'Álvaro Córdova',      phone: '097-789-0167', email: 'alvaro.cordova@email.com' },
  { name: 'Verónica Ibarra',     phone: '099-890-1278', email: 'veronica.ibarra@email.com' },
  { name: 'Ricardo Sandoval',    phone: '098-901-2389', email: 'ricardo.sandoval@email.com' },
  { name: 'Patricia Molina',     phone: '097-012-3490', email: 'patricia.molina@email.com' },
  { name: 'Javier Cabrera',      phone: '099-123-4502', email: 'javier.cabrera@email.com' },
  { name: 'Claudia Arévalo',     phone: '098-234-5613', email: 'claudia.arevalo@email.com' },
  { name: 'Mauricio Serrano',    phone: '097-345-6724', email: 'mauricio.serrano@email.com' },
  { name: 'Lorena Cáceres',      phone: '099-456-7835', email: 'lorena.caceres@email.com' },
  { name: 'Hugo Montoya',        phone: '098-567-8946', email: 'hugo.montoya@email.com' },
  { name: 'Silvia Andrade',      phone: '097-678-9057', email: 'silvia.andrade@email.com' },
  { name: 'Ernesto Peña',        phone: '099-789-0168', email: 'ernesto.pena@email.com' },
  { name: 'Karla Zambrano',      phone: '098-890-1279', email: 'karla.zambrano@email.com' },
  { name: 'Manuel Tapia',        phone: '097-901-2390', email: 'manuel.tapia@email.com' },
  { name: 'Elena Acosta',        phone: '099-012-3491', email: 'elena.acosta@email.com' },
  { name: 'Ramiro Chávez',       phone: '098-123-4502', email: 'ramiro.chavez@email.com' },
  { name: 'Ximena Proaño',       phone: '097-234-5613', email: 'ximena.proano@email.com' },
  { name: 'Iván Alvarado',       phone: '099-345-6724', email: 'ivan.alvarado@email.com' },
  { name: 'Cecilia Bravo',       phone: '098-456-7835', email: 'cecilia.bravo@email.com' },
  { name: 'Gustavo Peñafiel',    phone: '097-567-8946', email: 'gustavo.penafiel@email.com' },
  { name: 'Miriam Toapanta',     phone: '099-678-9057', email: 'miriam.toapanta@email.com' },
  { name: 'Óscar Quinatoa',      phone: '098-789-0168', email: 'oscar.quinatoa@email.com' },
  { name: 'Rosa Pilataxi',       phone: '097-890-1279', email: 'rosa.pilataxi@email.com' },
  { name: 'Luis Guamán',         phone: '099-901-2390', email: 'luis.guaman@email.com' },
  { name: 'Teresa Chuqui',       phone: '098-012-3491', email: 'teresa.chuqui@email.com' },
];

function module10CheckDigit(firstNineDigits) {
  const coefficients = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  const sum = coefficients.reduce((total, coefficient, index) => {
    const product = Number(firstNineDigits[index]) * coefficient;
    return total + (product > 9 ? product - 9 : product);
  }, 0);
  return sum % 10 === 0 ? 0 : 10 - (sum % 10);
}

function makeCedula(index) {
  const firstNineDigits = `17${String(index).padStart(7, '0')}`.slice(0, 9);
  return `${firstNineDigits}${module10CheckDigit(firstNineDigits)}`;
}

const companies = [
  {
    contact_type: 'company',
    business_name: 'Tecnologia y Sistemas del Austro S.A.',
    identification: '1790085783001',
    phone: '02-400-1000',
    email: 'contacto@tecnoaustro.ec',
  },
  {
    contact_type: 'company',
    business_name: 'Servicios Comerciales Andinos Cia. Ltda.',
    identification: '1790001237001',
    phone: '04-500-2000',
    email: 'ventas@andinos.ec',
  },
  {
    contact_type: 'company',
    business_name: 'Empresa Publica Metropolitana',
    identification: '1760001040001',
    phone: '02-600-3000',
    email: 'info@metropolitana.gob.ec',
  },
];

const contacts = rawContacts.map((contact, index) => {
  const [firstName, ...lastNameParts] = contact.name.split(' ');
  return {
    contact_type: 'person',
    first_name: firstName,
    last_name: lastNameParts.join(' '),
    identification: makeCedula(index + 1),
    phone: contact.phone,
    email: contact.email,
  };
}).concat(companies);

const db = createConnection();
migrate(db);

const contactsRepository = createContactsRepository(db);

const insertAll = db.transaction((rows) => {
  for (const c of rows) {
    contactsRepository.createContact(c);
  }
});

insertAll(contacts);
db.close();
console.log(`${contacts.length} contactos insertados.`);
