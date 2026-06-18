const avatarColors = [
  '#0f766e',
  '#2563eb',
  '#7c3aed',
  '#be123c',
  '#b45309',
  '#4d7c0f',
  '#0369a1',
  '#9f1239',
  '#6d28d9',
  '#15803d',
];

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function firstAlphaNumeric(value) {
  const match = normalizeText(value).match(/[\p{L}\p{N}]/u);
  return match ? match[0] : '';
}

function initialsFromPerson(contact) {
  const firstInitial = firstAlphaNumeric(contact.first_name || contact.name);
  const lastName = normalizeText(contact.last_name);

  if (!lastName) {
    return normalizeText(contact.name).slice(0, 3) || '?';
  }

  const compactLastName = lastName.replace(/\s+/g, '');
  const lastInitial = compactLastName[0] || '';
  const lastLetter = compactLastName.length > 1
    ? compactLastName[compactLastName.length - 1]
    : '';

  return `${firstInitial}${lastInitial}${lastLetter}`.slice(0, 3) || '?';
}

function initialsFromWords(value) {
  const words = normalizeText(value).split(' ').filter(Boolean);
  const wordInitials = words.map(word => word[0]).join('');

  if (wordInitials.length >= 2) {
    return wordInitials.slice(0, 3);
  }

  return (wordInitials || words.join('').slice(0, 3) || '?').slice(0, 3);
}

function avatarInitials(contact) {
  if (!contact) return '?';

  if (contact.contact_type === 'company') {
    return initialsFromWords(contact.business_name || contact.name);
  }

  return initialsFromPerson(contact);
}

function stableHash(value) {
  const text = normalizeText(value);
  let hash = 2166136261;

  for (const char of text) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function avatarColor(contact) {
  const name = contact && (contact.name || contact.business_name || `${contact.first_name || ''} ${contact.last_name || ''}`);
  return avatarColors[stableHash(name) % avatarColors.length];
}

module.exports = {
  avatarColor,
  avatarInitials,
};
