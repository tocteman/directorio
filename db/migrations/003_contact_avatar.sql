-- Guardamos una copia procesada como BLOB para mantener la app autocontenida y evitar limpieza de archivos en disco.
ALTER TABLE contacts ADD COLUMN avatar_data BLOB;
ALTER TABLE contacts ADD COLUMN avatar_mime_type TEXT;
