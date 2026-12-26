import { createApp } from "./app.js";
import { openStore } from "./db.js";
import { gemini, ruleBased } from "./extract.js";

try { process.loadEnvFile(); } catch {  }
const { PORT = "3000", DB_FILE = "profiles.db", GEMINI_API_KEY, GEMINI_MODEL } = process.env;
if (GEMINI_API_KEY && !GEMINI_MODEL) throw new Error("Set GEMINI_MODEL when GEMINI_API_KEY is set");

const extract = GEMINI_API_KEY ? gemini(GEMINI_API_KEY, GEMINI_MODEL!) : ruleBased;
createApp(openStore(DB_FILE), extract).listen(Number(PORT), () =>
  console.log(`Listening on :${PORT} (${GEMINI_API_KEY ? "Gemini" : "rule-based"} extractor)`));
