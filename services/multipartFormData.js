function parseHeaderLines(rawHeaders) {
  return rawHeaders.split('\r\n').reduce((headers, line) => {
    const separatorIndex = line.indexOf(':');
    if (separatorIndex === -1) return headers;

    const name = line.slice(0, separatorIndex).trim().toLowerCase();
    const value = line.slice(separatorIndex + 1).trim();
    headers[name] = value;
    return headers;
  }, {});
}

function parseContentDisposition(value = '') {
  return value.split(';').reduce((result, part) => {
    const [rawKey, ...rawValue] = part.trim().split('=');
    const key = rawKey.toLowerCase();

    if (!rawValue.length) {
      result.type = key;
      return result;
    }

    result[key] = rawValue.join('=').replace(/^"|"$/g, '');
    return result;
  }, {});
}

function parseMultipartFormData(buffer, contentType = '') {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);

  if (!boundaryMatch) {
    throw new Error('No se encontro el limite multipart del archivo.');
  }

  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const rawBody = buffer.toString('latin1');
  const parts = rawBody.split(`--${boundary}`);
  const fields = {};
  const files = [];

  for (let rawPart of parts) {
    if (!rawPart || rawPart === '--' || rawPart === '--\r\n') continue;

    if (rawPart.startsWith('\r\n')) {
      rawPart = rawPart.slice(2);
    }

    if (rawPart.endsWith('--')) {
      rawPart = rawPart.slice(0, -2);
    }

    if (rawPart.endsWith('\r\n')) {
      rawPart = rawPart.slice(0, -2);
    }

    const headerEnd = rawPart.indexOf('\r\n\r\n');
    if (headerEnd === -1) continue;

    const headers = parseHeaderLines(rawPart.slice(0, headerEnd));
    const content = rawPart.slice(headerEnd + 4);
    const disposition = parseContentDisposition(headers['content-disposition']);
    const name = disposition.name;

    if (!name) continue;

    const contentBuffer = Buffer.from(content, 'latin1');

    if (disposition.filename) {
      files.push({
        name,
        filename: disposition.filename,
        contentType: headers['content-type'],
        buffer: contentBuffer,
      });
    } else {
      fields[name] = contentBuffer.toString('utf8');
    }
  }

  return { fields, files };
}

module.exports = {
  parseMultipartFormData,
};
