ALTER TABLE contacts ADD COLUMN contact_type TEXT NOT NULL DEFAULT 'person';
ALTER TABLE contacts ADD COLUMN identification TEXT;
ALTER TABLE contacts ADD COLUMN first_name TEXT;
ALTER TABLE contacts ADD COLUMN last_name TEXT;
ALTER TABLE contacts ADD COLUMN business_name TEXT;

UPDATE contacts
SET first_name = name,
    last_name = 'Migrado',
    identification = '1712345675'
WHERE contact_type = 'person'
  AND (first_name IS NULL OR identification IS NULL);
