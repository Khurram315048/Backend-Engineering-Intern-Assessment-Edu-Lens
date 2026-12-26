import { DatabaseSync } from "node:sqlite";
import { CATEGORIES, type Item } from "./extract.js";

export function openStore(file: string) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY, student_id TEXT NOT NULL, text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
    CREATE TABLE IF NOT EXISTS items (
      student_id TEXT NOT NULL, category TEXT NOT NULL, key TEXT NOT NULL,
      name TEXT NOT NULL, status TEXT NOT NULL, note_id INTEGER NOT NULL REFERENCES notes(id),
      PRIMARY KEY (student_id, category, key));
    CREATE TABLE IF NOT EXISTS changes (
      id INTEGER PRIMARY KEY, note_id INTEGER NOT NULL REFERENCES notes(id),
      category TEXT NOT NULL, name TEXT NOT NULL, action TEXT NOT NULL, status TEXT NOT NULL);
  `);
  const all = (sql: string, ...p: any[]) => db.prepare(sql).all(...p) as any[];
  const run = (sql: string, ...p: any[]) => db.prepare(sql).run(...p);
  const keyOf = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, " ").trim();
  const lastNote = (id: string) => all("SELECT text FROM notes WHERE student_id=? ORDER BY id DESC LIMIT 1", id)[0]?.text;

  return {
    close: () => db.close(),
    isRepeat: (id: string, text: string) => lastNote(id) === text,

    apply(id: string, text: string, items: Item[]) {
      db.exec("BEGIN IMMEDIATE");
      try {
        
        if (lastNote(id) === text) {
          db.exec("COMMIT");
          return { duplicate: true, changes: [] };
        }
        const noteId = Number(run("INSERT INTO notes (student_id, text) VALUES (?, ?)", id, text).lastInsertRowid);
        const changes: (Item & { action: "added" | "updated" })[] = [];
        for (const item of items) {
          const key = keyOf(item.name);
          if (!key) continue;
          
          let found = all("SELECT category, name, status FROM items WHERE student_id=? AND key=?", id, key)
            .filter((r) => item.status === "dropped" || r.category === item.category);
          const action = found.length ? "updated" : "added";
          if (!found.length) found = [{ category: item.category, name: item.name, status: null }];
          for (const old of found) {
            if (old.status === item.status) continue; 
            run(`INSERT INTO items VALUES (?, ?, ?, ?, ?, ?)
                 ON CONFLICT DO UPDATE SET status=excluded.status, note_id=excluded.note_id`,
              id, old.category, key, old.name, item.status, noteId);
            run("INSERT INTO changes (note_id, category, name, action, status) VALUES (?, ?, ?, ?, ?)",
              noteId, old.category, old.name, action, item.status);
            changes.push({ category: old.category, name: old.name, status: item.status, action });
          }
        }
        db.exec("COMMIT");
        return { duplicate: false, changes };
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },

    profile(id: string) {
      if (lastNote(id) === undefined) return null;
      const rows = all("SELECT category, name, status, note_id AS noteId FROM items WHERE student_id=?", id);
      return {
        studentId: id,
        profile: Object.fromEntries(CATEGORIES.map((c) =>
          [c, rows.filter((r) => r.category === c).map(({ category, ...r }) => r)])),
        recentChanges: all(`SELECT c.category, c.name, c.action, c.status, n.id AS noteId, n.text AS note, n.created_at AS at
          FROM changes c JOIN notes n ON n.id = c.note_id WHERE n.student_id=? ORDER BY c.id DESC LIMIT 20`, id),
      };
    },
  };
}
