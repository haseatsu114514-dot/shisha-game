CREATE TABLE vs_rooms (
  code TEXT PRIMARY KEY NOT NULL,
  attempt TEXT UNIQUE,
  version TEXT NOT NULL,
  expires INTEGER NOT NULL,
  state TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX vs_expiry ON vs_rooms (expires);
--> statement-breakpoint
CREATE TABLE vs_invites (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  reset_at INTEGER NOT NULL,
  total INTEGER NOT NULL
);
