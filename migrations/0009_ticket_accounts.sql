CREATE TABLE IF NOT EXISTS ticket_accounts (email TEXT PRIMARY KEY, id TEXT UNIQUE NOT NULL, nickname TEXT NOT NULL DEFAULT '', share_history INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS ticket_access (hash TEXT PRIMARY KEY, email TEXT NOT NULL, kind TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ticket_access_expiry ON ticket_access(expires);
CREATE INDEX IF NOT EXISTS orders_ticket_email ON orders(lower(email));
