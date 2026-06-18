const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const AVATAR_MAX_SIZE_BYTES = 1024 * 1024;
const allowedMimeTypes = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

function hasExpectedImageSignature(file) {
  const bytes = fs.readFileSync(file.path);

  if (file.mimetype === 'image/png') {
    return bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
  }

  if (file.mimetype === 'image/jpeg') {
    return bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff;
  }

  if (file.mimetype === 'image/gif') {
    const header = bytes.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }

  if (file.mimetype === 'image/webp') {
    return bytes.length >= 12 &&
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP';
  }

  return false;
}

function createAvatarUpload(avatarUploadDir) {
  const storage = multer.diskStorage({
    destination(req, file, cb) {
      fs.mkdirSync(avatarUploadDir, { recursive: true });
      cb(null, avatarUploadDir);
    },
    filename(req, file, cb) {
      const extension = allowedMimeTypes.get(file.mimetype) || '';
      cb(null, `${crypto.randomUUID()}${extension}`);
    },
  });

  const upload = multer({
    storage,
    limits: {
      fileSize: AVATAR_MAX_SIZE_BYTES,
      files: 1,
    },
    fileFilter(req, file, cb) {
      if (!allowedMimeTypes.has(file.mimetype)) {
        return cb(new Error('Solo se permiten imagenes PNG, JPG, WebP o GIF.'));
      }

      return cb(null, true);
    },
  }).single('avatar');

  return function avatarUpload(req, res, next) {
    upload(req, res, error => {
      if (error) {
        req.avatarUploadError = error.code === 'LIMIT_FILE_SIZE'
          ? 'La foto debe pesar 1 MB o menos.'
          : error.message;
      } else if (req.file && !hasExpectedImageSignature(req.file)) {
        req.avatarUploadError = 'El archivo subido no parece ser una imagen valida.';
        fs.rm(req.file.path, { force: true }, () => {});
      }

      next();
    });
  };
}

module.exports = {
  AVATAR_MAX_SIZE_BYTES,
  createAvatarUpload,
};
