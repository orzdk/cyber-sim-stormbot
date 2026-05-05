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

// ─── Action filtering helpers ──────────────────────────────────────────────

const byType = (actions, ...types) => {
  for (const t of types) {
    const hit = actions.find((a) => a.type === t);
    if (hit) return hit;
  }
  return null;
};

const allByType = (actions, ...types) => actions.filter((a) => types.includes(a.type));
const labelMatches = (a, regex) => regex.test(a.label || "");
const byLabel = (actions, regex) => actions.find((a) => labelMatches(a, regex)) || null;

function selectAction(request) {

  const actions = Array.isArray(request.legalActions)
    ? request.legalActions
    : Array.isArray(request.possibleActions)
      ? request.possibleActions
      : [];

  if (actions.length === 0) return null;

  const turn = request.turn || {};
  const pending = request.pending || null;
  const step = (turn.step || "").toLowerCase();
  const stage = (turn.stage || "").toLowerCase();

  // ── Pending / effect_choice ────────────────────────────────────────────
  if (pending) {
    const pendingActions = actions.filter(
      (a) => a.source === "pending" || a.pendingType,
    );

    const accept =
      pendingActions.find((a) => a.pendingType === "confirm_optional" && labelMatches(a, /^(accept|yes|confirm|ok)\b/i)) ||
      pendingActions.find((a) => labelMatches(a, /\baccept|\byes\b|\bconfirm\b/i));
    if (accept) return accept;

    const amounts = pendingActions.filter((a) => a.pendingType === "choose_amount");
    if (amounts.length > 0) {
      let best = amounts[0];
      let bestN = -Infinity;
      for (const a of amounts) {
        const m = (a.label || "").match(/-?\d+/);
        const n = m ? parseInt(m[0], 10) : NaN;
        if (Number.isFinite(n) && n > bestN) { bestN = n; best = a; }
      }
      return best;
    }

    if (pendingActions.length > 0) return pendingActions[0];
  }

  // ── Setup: mulligan + pick play order ──────────────────────────────────
  if (step === "setup" || stage === "setup" || actions.some((a) => a.source === "setup")) {
    const goFirst = byLabel(actions, /\b(first|go first|play first|on the play)\b/i);
    if (goFirst) return goFirst;

    const keep = byLabel(actions, /\bkeep\b/i);
    if (keep) return keep;

    const setupAction = actions.find((a) => a.source === "setup");
    if (setupAction) return setupAction;
  }

  // ── Defensive step ─────────────────────────────────────────────────────
  if (step === "defense" || step === "defensive" || actions.some((a) => a.type === "blocker" || a.type === "pass_defensive" || a.type === "call_legend_defensive")) {
    const block = byType(actions, "blocker");
    if (block) return block;

    const legendDef = byType(actions, "call_legend_defensive");
    if (legendDef) return legendDef;

    const pass = byType(actions, "pass_defensive");
    if (pass) return pass;
  }

  // ── Attack step ────────────────────────────────────────────────────────
  if (step === "attack" || actions.some((a) => a.type === "declare_attack")) {
    const attacks = allByType(actions, "declare_attack");
    if (attacks.length > 0) {
      const facePref = attacks.find((a) => labelMatches(a, /\b(player|face|opponent|head)\b/i));
      if (facePref) return facePref;
      return attacks[0];
    }
    const endAttacks = byType(actions, "end_attacks");
    if (endAttacks) return endAttacks;
  }

  // ── Choose gig die ─────────────────────────────────────────────────────
  const roll = byType(actions, "roll_die", "choose_gig_die");

  if (roll && (step === "" || step === "play" || step === "roll" || actions.length <= 3)) {
    return roll;
  }

  // ── Choose gig to steal ────────────────────────────────────────────────

  const steal = byType(actions, "choose_gig_to_steal", "steal_gig");
  if (steal) return steal;

  // ── Play phase priorities ──────────────────────────────────────────────
  const plays = allByType(actions, "play_card");
  if (plays.length > 0) {
    return plays[0];
  }

  const callLegend = byType(actions, "call_legend");
  if (callLegend) return callLegend;

  const tap = byType(actions, "tap_resource");
  if (tap) return tap;

  const sell = byType(actions, "sell_card");
  if (sell) return sell;

  // ── End phase / end turn ───────────────────────────────────────────────
  const end = byType(actions, "end_phase", "end_turn", "end_attacks");
  if (end) return end;

  return actions[0];
}

// ─── Route handlers ────────────────────────────────────────────────────────

const handleReady = () => BOT_PROFILE;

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

// ─── Boot ──────────────────────────────────────────────────────────────────

await serve(PORT, {
  "POST /ready": handleReady,
  "POST /cards": handleCards,
  "POST /sync":  handleSync,
});

console.log(`${BOT_PROFILE.name} (${BOT_PROFILE.botId}) listening on ${PORT}`);
