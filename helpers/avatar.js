function normalizeAvatarName(contact = {}) {
  return String(
    contact.name ||
    contact.business_name ||
    `${contact.first_name || ''} ${contact.last_name || ''}`
  ).trim();
}

function stripAccents(value) {
  return value.normalize('NFD').replace(/\p{Mn}/gu, '');
}

function avatarInitials(contact) {
  const name = normalizeAvatarName(contact);
  const words = stripAccents(name).split(/\s+/).filter(Boolean);

  if (words.length === 0) return '?';

  return words
    .slice(0, 2)
    .map(word => Array.from(word)[0].toUpperCase())
    .join('');
}

function avatarColor(contact) {
  const palette = [
    '#2563eb',
    '#0f766e',
    '#b45309',
    '#be123c',
    '#6d28d9',
    '#047857',
    '#c2410c',
    '#4338ca',
    '#a21caf',
    '#0369a1',
  ];
  const value = stripAccents(normalizeAvatarName(contact)).toLowerCase();
  let hash = 0;

  for (const char of value) {
    hash = ((hash << 5) - hash) + char.codePointAt(0);
    hash |= 0;
  }

  return palette[Math.abs(hash) % palette.length];
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function avatarSvg(contact) {
  const color = avatarColor(contact);
  const initials = escapeXml(avatarInitials(contact));

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="${initials}">
  <rect width="128" height="128" rx="64" fill="${color}"/>
  <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="44" font-weight="700">${initials}</text>
</svg>`;
}

module.exports = {
  avatarColor,
  avatarInitials,
  avatarSvg,
};
