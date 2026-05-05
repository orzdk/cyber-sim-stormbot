import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Card database, keyed by `number` (e.g. "α001", "131", "132a") — the same
// key the engine emits in `sourceCardId` on legal action objects, mirroring
// server-ai.js's `db[card.number]` indexing.
//
// Each entry has: name, subname, type, subtype, cost, power, ram, keywords,
// rules_text, set, number, eddie, color, image, url.
export const CARD_DB = new Map();

export const card = (id) => CARD_DB.get(id) || null;

// Replace the full DB. Returns the number of cards actually loaded (entries
// without a string `number` are skipped). Used by the /cards push endpoint
// and at module init.
export function setCards(list) {
  CARD_DB.clear();
  let loaded = 0;
  for (const c of list) {
    if (c && typeof c.number === "string") {
      CARD_DB.set(c.number, c);
      loaded++;
    }
  }
  return loaded;
}

// Best-effort initial load from cards.json sitting next to this module.
// If absent or malformed, the bot still boots — the DB stays empty until
// the server pushes via /cards.
try {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const raw = fs.readFileSync(path.join(here, "cards.json"), "utf8");
  const loaded = setCards(JSON.parse(raw));
  console.log(`Loaded ${loaded} cards from cards.json`);
} catch (err) {
  console.warn(`cards.json not loaded: ${err.message}`);
}
