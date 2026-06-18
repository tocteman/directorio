const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const maxAvatarSizeBytes = 5 * 1024 * 1024;
const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const extensionsByMimeType = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

class AvatarUploadError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AvatarUploadError';
  }
}

function ensureAvatarDirectory(avatarsDir) {
  fs.mkdirSync(avatarsDir, { recursive: true });
}

function createAvatarUpload(avatarsDir) {
  ensureAvatarDirectory(avatarsDir);

  const storage = multer.diskStorage({
    destination(req, file, done) {
      done(null, avatarsDir);
    },
    filename(req, file, done) {
      const extension = extensionsByMimeType[file.mimetype] || '';
      done(null, `${crypto.randomUUID()}${extension}`);
    },
  });

  return multer({
    storage,
    limits: {
      fileSize: maxAvatarSizeBytes,
      files: 1,
    },
    fileFilter(req, file, done) {
      if (!allowedMimeTypes.has(file.mimetype)) {
        return done(new AvatarUploadError('Solo se permiten imagenes JPG, PNG o WebP.'));
      }

      return done(null, true);
    },
  });
}

function formatAvatarUploadError(error) {
  if (!error) return null;

  if (error instanceof AvatarUploadError) {
    return error.message;
  }

  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return 'La imagen debe pesar 5 MB o menos.';
  }

  return 'No se pudo procesar la imagen del avatar.';
}

function detectImageMimeType(filePath) {
  const buffer = fs.readFileSync(filePath);

  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }

  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

function validateAvatarFile(file) {
  if (!file) return null;

  const detectedMimeType = detectImageMimeType(file.path);

  if (!detectedMimeType || detectedMimeType !== file.mimetype) {
    return 'El archivo seleccionado no parece ser una imagen valida.';
  }

  return null;
}

function avatarMetadata(file) {
  if (!file) {
    return {
      avatar_filename: null,
      avatar_mime_type: null,
    };
  }

  return {
    avatar_filename: path.basename(file.filename),
    avatar_mime_type: file.mimetype,
  };
}

function removeAvatarFile(avatarsDir, filename) {
  if (!filename || path.basename(filename) !== filename) return;

  fs.rmSync(path.join(avatarsDir, filename), { force: true });
}

module.exports = {
  avatarMetadata,
  createAvatarUpload,
  formatAvatarUploadError,
  maxAvatarSizeBytes,
  removeAvatarFile,
  validateAvatarFile,
};
