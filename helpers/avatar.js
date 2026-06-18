const avatarColors = [
  '#1f7a8c',
  '#b23a48',
  '#2f6f3e',
  '#6a4c93',
  '#a44a3f',
  '#2a6f97',
  '#5f6f52',
  '#85586f',
  '#4f6f52',
  '#7f4f24',
];

function contactDisplayName(contact) {
  if (!contact) return '';

  return contact.business_name
    || contact.name
    || [contact.first_name, contact.last_name].filter(Boolean).join(' ');
}

function wordsFromName(name) {
  return String(name || '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function avatarInitials(contact) {
  const words = wordsFromName(contactDisplayName(contact));

  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return '?';
}

function hashString(value) {
  let hash = 0;

  for (const char of value) {
    hash = ((hash * 31) + char.codePointAt(0)) >>> 0;
  }

  return hash;
}

function avatarColor(contact) {
  const name = contactDisplayName(contact)
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase();
  const hash = hashString(name);

  return avatarColors[hash % avatarColors.length];
}

module.exports = {
  avatarColor,
  avatarInitials,
};
