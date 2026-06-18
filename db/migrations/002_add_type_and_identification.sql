ALTER TABLE contacts ADD COLUMN type           TEXT NOT NULL DEFAULT 'persona';
ALTER TABLE contacts ADD COLUMN identification TEXT NOT NULL DEFAULT '';

-- Índice único que ignora los registros existentes con identification vacío
-- para no forzar unicidad en datos que aún no han sido completados.
CREATE UNIQUE INDEX idx_contacts_identification
  ON contacts (identification)
  WHERE identification != '';
