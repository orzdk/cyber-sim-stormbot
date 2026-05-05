import http from "node:http";

export function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

export function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      try { resolve(body.trim() ? JSON.parse(body) : {}); }
      catch (error) { reject(error); }
    });
    req.on("error", reject);
  });
}

// Throw from a route handler to send a non-200 response.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Tiny route dispatcher. Routes are keyed `"METHOD /path"`. Each handler
// signature is `async (req, body) => responseBody`. Handlers return their
// JSON response body for a 200; throw `new HttpError(status, msg)` to send
// a non-200; throw anything else for a generic 400.
export function serve(port, routes) {
  const server = http.createServer(async (req, res) => {
    const key = `${req.method} ${req.url}`;
    const handler = routes[key];
    if (!handler) {
      sendJson(res, 404, { ok: false, error: "Not found." });
      return;
    }
    try {
      const body = await readJson(req);
      const result = await handler(req, body);
      sendJson(res, 200, result ?? { ok: true });
    } catch (error) {
      const status = error?.status ?? 400;
      sendJson(res, status, { ok: false, error: error?.message || "Invalid request." });
    }
  });
  return new Promise((resolve) => {
    server.listen(port, "0.0.0.0", () => resolve(server));
  });
}
