-- append-only: the newest row per scene wins, older rows allow undo
CREATE TABLE IF NOT EXISTS picks (id INTEGER PRIMARY KEY AUTOINCREMENT, album TEXT NOT NULL, scene TEXT NOT NULL,
  sel TEXT NOT NULL, star TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now')));
-- per-photo best on/off from the album viewer; the newest of this and the scene pick wins
CREATE TABLE IF NOT EXISTS stars (id INTEGER PRIMARY KEY AUTOINCREMENT, album TEXT NOT NULL, photo TEXT NOT NULL,
  best INTEGER NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now')));
-- soft delete: hidden everywhere except the trash view; the newest row per photo wins
CREATE TABLE IF NOT EXISTS trash (id INTEGER PRIMARY KEY AUTOINCREMENT, album TEXT NOT NULL, photo TEXT NOT NULL,
  gone INTEGER NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now')));
-- family comments on a photo; deleting only sets the flag
CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, album TEXT NOT NULL, photo TEXT NOT NULL,
  name TEXT NOT NULL, body TEXT NOT NULL, by TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL DEFAULT (datetime('now')));
-- one like per person per photo
CREATE TABLE IF NOT EXISTS likes (album TEXT NOT NULL, photo TEXT NOT NULL, by TEXT NOT NULL, name TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (album, photo, by));
