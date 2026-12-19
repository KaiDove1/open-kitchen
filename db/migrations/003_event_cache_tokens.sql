ALTER TABLE events ADD COLUMN IF NOT EXISTS cache_read_tokens  integer NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN IF NOT EXISTS cache_write_tokens integer NOT NULL DEFAULT 0;
