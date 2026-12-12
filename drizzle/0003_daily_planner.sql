CREATE TABLE IF NOT EXISTS daily_planner (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  revision INTEGER NOT NULL DEFAULT 0,
  payload TEXT NOT NULL
);
INSERT OR IGNORE INTO daily_planner(id,payload) VALUES(1,'{"days":{},"tools":{}}');
