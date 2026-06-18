function stripBom(value) {
  return value.charCodeAt(0) === 0xfeff ? value.slice(1) : value;
}

function normalizeHeader(value) {
  return stripBom(String(value || ''))
    .trim()
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function isEmptyRow(row) {
  return row.every(cell => !String(cell || '').trim());
}

function parseCsvRows(text) {
  const source = stripBom(String(text || ''));
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  function pushField() {
    row.push(field);
    field = '';
  }

  function pushRow() {
    pushField();
    if (!isEmptyRow(row)) {
      rows.push(row);
    }
    row = [];
  }

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];

    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field === '') {
      inQuotes = true;
    } else if (char === ',') {
      pushField();
    } else if (char === '\n') {
      pushRow();
    } else if (char === '\r') {
      if (source[i + 1] === '\n') {
        i += 1;
      }
      pushRow();
    } else {
      field += char;
    }
  }

  if (inQuotes) {
    throw new Error('El CSV tiene comillas sin cerrar.');
  }

  pushRow();
  return rows;
}

function parseCsv(text) {
  const rows = parseCsvRows(text);

  if (rows.length === 0) {
    return { headers: [], records: [] };
  }

  const headers = rows[0].map(normalizeHeader);

  if (headers.every(header => !header)) {
    throw new Error('El CSV no tiene cabeceras validas.');
  }

  const records = rows.slice(1).map((cells, index) => {
    const values = {};

    headers.forEach((header, cellIndex) => {
      if (!header) return;
      values[header] = String(cells[cellIndex] || '').trim();
    });

    return {
      rowNumber: index + 2,
      values,
    };
  });

  return { headers, records };
}

module.exports = {
  normalizeHeader,
  parseCsv,
  parseCsvRows,
};
