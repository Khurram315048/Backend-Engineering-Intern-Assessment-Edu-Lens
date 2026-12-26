import express, { type ErrorRequestHandler } from "express";
import { openStore } from "./db.js";
import { ExtractionError, parseItems, type Extractor } from "./extract.js";

export const MAX_NOTE=2000;

export function createApp(store: ReturnType<typeof openStore>, extract: Extractor)
{
  const app=express();
  app.use(express.json({ limit: "20kb" }));

  app.param("id", (_req, res, next, id) => {
    if (/^[\w-]{1,64}$/.test(id)) return next();
    res.status(400).json({ error: "Student id must be 1-64 letters, digits, '_' or '-'" });
  });

  app.post("/students/:id/updates", async (req, res) => {
    const id = String(req.params.id);
    const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
    if (!note) return void res.status(400).json({ error: "Body must be JSON with a non-empty string 'note'" });
    if (note.length > MAX_NOTE) return void res.status(413).json({ error: `Note exceeds ${MAX_NOTE} characters` });
    if (store.isRepeat(id, note)) return void res.json({ duplicate: true, changes: [] }); 

    let items;
    try {
      items = parseItems(await extract(note));
    } catch (e) {
      console.error(e);
      const reason = e instanceof ExtractionError ? e.message : "AI provider unreachable";
      return void res.status(502).json({ error: `${reason}. Profile unchanged; please retry.` });
    }
    
    if (!items.length) return void res.status(422).json({ error: "No profile information found in this note" });
    const result = store.apply(id, note, items);
    res.status(result.duplicate ? 200 : 201).json(result);
  });

  app.get("/students/:id/profile", (req, res) => {
    const profile = store.profile(String(req.params.id));
    if (!profile) return void res.status(404).json({ error: "Student not found" });
    res.json(profile);
  });

  app.use((_req, res) => void res.status(404).json({ error: "Route not found" }));

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    const status = err.status ?? 500; 
    if (status >= 500) console.error(err);
    res.status(status).json({
      error: err.type === "entity.parse.failed" ? "Request body is not valid JSON"
        : status < 500 ? err.message : "Internal server error",
    });
  };
  app.use(onError);
  return app;
}
