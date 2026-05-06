import { serve, HttpError } from "./e-bot-network.js";
import { card, setCards } from "./e-bot-cards.js";

const PORT = Number.parseInt(process.env.PORT ?? "3100", 10);

const BOT_PROFILE = {
  ok: true,
  ready: true,
  botId: process.env.BOT_ID ?? "community.punksim-bot",
  name: process.env.BOT_NAME ?? "PunkSimBot",
  version: "0.2.0",
  apiVersions: ["v1alpha1"],
};

const byType = (actions, ...types) => {
  for (const t of types) {
    const hit = actions.find((a) => a.type === t);
    if (hit) return hit;
  }
  return null;
};

function selectAction(request) {
  const actions = Array.isArray(request.legalActions)
    ? request.legalActions
    : Array.isArray(request.possibleActions)
      ? request.possibleActions
      : [];

  if (actions.length === 0) return null;

  return (
    byType(actions, "play_card") ??
    byType(actions, "call_legend") ??
    byType(actions, "attack_player") ??
    byType(actions, "roll_die") ??
    byType(actions, "end_turn") ??
    actions[0]
  );
}

// ─── Route handlers ────────────────────────────────────────────────────────

const handleReady = () => BOT_PROFILE;

const handleSync = (req, body) => {

  if (body.status && body.status !== "acting") {
    return { ok: true, actionId: null, requestId: body.requestId };
  }
  
  const action = selectAction(body);

  return {
    ok: true,
    actionId: action ? action.actionId : null,
    requestId: body.requestId,
    debug: action ? { picked: action.type, label: action.label } : undefined,
  };
};

const handleCards = (req, body) => {
  const list = Array.isArray(body)
    ? body
    : Array.isArray(body?.cards) ? body.cards : null;
  if (!list) {
    throw new HttpError(400, "Expected JSON array of cards (or { cards: [...] }).");
  }
  const count = setCards(list);
  console.log(`/cards: replaced DB with ${count} cards`);
  return { ok: true, count };
};

// ─── Boot ──────────────────────────────────────────────────────────────────

await serve(PORT, {
  "POST /ready": handleReady,
  "POST /cards": handleCards,
  "POST /sync":  handleSync
});

console.log(`${BOT_PROFILE.name} (${BOT_PROFILE.botId}) listening on ${PORT}`);
