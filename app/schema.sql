-- Graphic Generator database (Cloudflare D1)

-- One row per client per month: the month's posts as JSON. `rev` goes up on every save, and a
-- save must name the revision it started from, so simultaneous edits are caught.
CREATE TABLE IF NOT EXISTS months (
  client     TEXT NOT NULL,
  month      TEXT NOT NULL,          -- YYYY-MM
  data       TEXT NOT NULL,          -- { approved, posts:[…] }
  rev        INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (client, month)
);

-- A client review link: an unguessable token for one client's month.
CREATE TABLE IF NOT EXISTS reviews (
  token      TEXT PRIMARY KEY,
  client     TEXT NOT NULL,
  month      TEXT NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reviews_month ON reviews (client, month);

-- What the client said about each post (history kept; the latest per post is current).
CREATE TABLE IF NOT EXISTS responses (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  token      TEXT NOT NULL,
  post_id    TEXT NOT NULL,
  decision   TEXT NOT NULL,          -- approved | changes | declined | comment | edited
  note       TEXT,
  name       TEXT,
  created_at TEXT NOT NULL
);

-- The team's in-app notifications are the rows of `responses`; this only remembers which ones
-- each team member (their Cloudflare Access email) has read.
CREATE TABLE IF NOT EXISTS notice_reads (
  user        TEXT NOT NULL,
  response_id INTEGER NOT NULL,
  PRIMARY KEY (user, response_id)
);

-- Each client's messaging guide (the file itself is in R2).
CREATE TABLE IF NOT EXISTS guides (
  client     TEXT PRIMARY KEY,
  r2_key     TEXT NOT NULL,
  mime       TEXT NOT NULL,
  name       TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Per-client settings as JSON documents: 'events' (the client's event calendar, e.g. Spring
-- Forth's school calendar) and 'account' (posting days, formats, platforms, strategy notes).
CREATE TABLE IF NOT EXISTS settings (
  client     TEXT NOT NULL,
  key        TEXT NOT NULL,
  data       TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (client, key)
);

-- The photo library's changes on top of the photos built into each studio: one row per photo the
-- team uploaded (its file is in R2 under library/<client>/), and one per built-in photo they removed.
-- The API also creates this table on first use.
CREATE TABLE IF NOT EXISTS photos (
  client     TEXT NOT NULL,
  file       TEXT NOT NULL,          -- 'u/<id>.jpg' for an upload, else the built-in file's name
  builtin    INTEGER NOT NULL DEFAULT 0,
  data       TEXT,                   -- an upload's { kind, tags, desc, stage, project, name }
  added_at   TEXT,
  added_by   TEXT,
  removed_at TEXT,                   -- set while the photo is out of the library
  removed_by TEXT,
  PRIMARY KEY (client, file)
);

-- Graphics saved from the studio on their own (a flyer or one-off that isn't on a calendar post).
-- The PNG is in R2 at graphics/<client>/gallery/; `data` is { file, name, size, key, design }, key
-- being the layout + photos fingerprint the repeat check uses (lib/gallery.js). The API also
-- creates this table on first use. When the repeat count last started over is the 'gallery' setting.
CREATE TABLE IF NOT EXISTS gallery (
  client     TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT,
  PRIMARY KEY (client, id)
);

-- Everyone who can be @mentioned in a note: they join by signing in, or are added by hand in Team.
-- The API also creates these tables on first use.
CREATE TABLE IF NOT EXISTS team (
  email   TEXT PRIMARY KEY,
  name    TEXT,
  seen_at TEXT
);

-- One row per person named in a team note: it shows in their own notifications (the bell).
CREATE TABLE IF NOT EXISTS mentions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  to_user    TEXT NOT NULL,
  by_user    TEXT,
  by_name    TEXT,
  client     TEXT NOT NULL,
  month      TEXT NOT NULL,
  post_id    TEXT,
  topic      TEXT,
  iso        TEXT,
  note       TEXT,
  created_at TEXT NOT NULL,
  read_at    TEXT
);
CREATE INDEX IF NOT EXISTS mentions_to ON mentions (to_user, id);

-- Saved templates: a design the team kept to use again (app/lib/templates.js). `data` is
-- { state, src, slots, thumb, size }. A row with a starter template's id stands in for that starter.
-- Archived templates are hidden, never deleted. The API also creates this table on first use.
CREATE TABLE IF NOT EXISTS templates (
  client      TEXT NOT NULL,
  id          TEXT NOT NULL,
  name        TEXT NOT NULL,
  description TEXT,                  -- when to use it: shown to the team, and given to the art director
  data        TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  created_by  TEXT,
  updated_at  TEXT,
  updated_by  TEXT,
  archived_at TEXT,
  PRIMARY KEY (client, id)
);

-- Fix it: every fix or request the team typed, kept even when ClickUp can't be reached. `state` is
-- waiting | sending | sent; `context` is where it was sent from (app/lib/fixit.js). The API also
-- creates this table on first use.
CREATE TABLE IF NOT EXISTS fixes (
  id         TEXT PRIMARY KEY,
  client     TEXT,
  note       TEXT NOT NULL,
  name       TEXT,
  by_user    TEXT,
  context    TEXT NOT NULL,
  created_at TEXT NOT NULL,
  state      TEXT NOT NULL,
  claimed_at TEXT,
  task_url   TEXT,
  error      TEXT
);
