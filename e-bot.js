import http from "node:http";

const PORT = Number.parseInt(process.env.PORT ?? "3100", 10);

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);

  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        resolve(body.trim() ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function chooseAction(request) {
  const actions = Array.isArray(request.legalActions)
    ? request.legalActions
    : Array.isArray(request.possibleActions)
      ? request.possibleActions
      : [];

  return (
    actions.find((action) => action.type === "roll_die")
    ?? actions.find((action) => action.type === "play_card")
    ?? actions.find((action) => action.type === "end_turn")
    ?? actions[0]
    ?? null
  );
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/ready") {
      await readJson(req);
      sendJson(res, 200, {
        ok: true,
        ready: true,
        botId: "community.simple-bot",
        name: "Simple Bot",
        version: "0.1.0",
        apiVersions: ["v1alpha1"],
      });
      return;
    }

    if (req.method === "POST" && req.url === "/sync") {
      const request = await readJson(req);
      const action = chooseAction(request);

      sendJson(res, 200, action
        ? { ok: true, actionId: action.actionId }
        : { ok: true, actionId: null });
      return;
    }

    sendJson(res, 404, { ok: false, error: "Not found." });
  } catch (error) {
    sendJson(res, 400, { ok: false, error: "Invalid request." });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Simple Bot listening on ${PORT}`);
});