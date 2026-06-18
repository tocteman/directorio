const sharp = require('sharp');

const MAX_AVATAR_SIZE_BYTES = 10 * 1024 * 1024;
const AVATAR_IMAGE_SIZE = 512;
const AVATAR_WEBP_QUALITY = 80;

function validateAvatarFile(file) {
  if (!file) return null;

  if (!file.mimetype || !file.mimetype.startsWith('image/')) {
    return 'Solo se pueden subir imagenes.';
  }

  if (file.size > MAX_AVATAR_SIZE_BYTES) {
    return 'La imagen debe pesar maximo 10 MB.';
  }

  return null;
}

async function processAvatarFile(file) {
  const error = validateAvatarFile(file);

  if (error) {
    return { error };
  }

  if (!file) {
    return {
      avatar: {
        avatar_data: null,
        avatar_mime_type: null,
      },
    };
  }

  try {
    const buffer = await sharp(file.buffer)
      .rotate()
      .resize(AVATAR_IMAGE_SIZE, AVATAR_IMAGE_SIZE, {
        fit: 'cover',
        position: 'centre',
      })
      .webp({ quality: AVATAR_WEBP_QUALITY })
      .toBuffer();

    return {
      avatar: {
        avatar_data: buffer,
        avatar_mime_type: 'image/webp',
      },
    };
  } catch (processingError) {
    return { error: 'La imagen subida no es valida.' };
  }
}

module.exports = {
  AVATAR_IMAGE_SIZE,
  AVATAR_WEBP_QUALITY,
  MAX_AVATAR_SIZE_BYTES,
  processAvatarFile,
  validateAvatarFile,
};
