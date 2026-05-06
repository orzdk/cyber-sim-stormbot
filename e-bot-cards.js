import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const CARD_DB = new Map();

export const card = (id) => CARD_DB.get(id) || null;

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

try {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const raw = fs.readFileSync(path.join(here, "cards.json"), "utf8");
  const loaded = setCards(JSON.parse(raw));
  console.log(`Loaded ${loaded} cards from cards.json`);
} catch (err) {
  console.warn(`cards.json not loaded: ${err.message}`);
}
