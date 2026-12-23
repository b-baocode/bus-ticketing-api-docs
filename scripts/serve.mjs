// Local preview of dist/ with an optional same-origin proxy to the backend.
//
// The backend sends no CORS headers, so a browser blocks "Try it out" calls
// from a page on another origin. This server serves the docs and forwards
// /api/ and /pos/ to BACKEND_URL, so the calls stay same-origin. It listens on
// 127.0.0.1 only and is for local review, never for deployment.
//
//   DOCS_PORT    (default 8765)
//   BACKEND_URL  (default http://localhost:8888, the docker compose nginx)
import { createReadStream, statSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const port = Number(process.env.DOCS_PORT || 8765);
const backend = new URL(process.env.BACKEND_URL || "http://localhost:8888");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".yaml": "application/yaml; charset=utf-8",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
};

function proxy(req, res) {
  const headers = { ...req.headers, host: backend.host };
  delete headers.origin;
  delete headers.referer;
  const upstream = http.request(
    { protocol: backend.protocol, hostname: backend.hostname, port: backend.port, method: req.method, path: req.url, headers },
    (up) => {
      res.writeHead(up.statusCode, up.headers);
      up.pipe(res);
    },
  );
  upstream.on("error", (err) => {
    res.writeHead(502, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: { code: "DOCS_PROXY_UNREACHABLE", message: `backend ${backend.origin} unreachable: ${err.code}` } }));
  });
  req.pipe(upstream);
}

function serveStatic(req, res) {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  } catch {
    res.writeHead(400, { "content-type": types[".txt"] }).end("bad request\n");
    return;
  }
  if (path === "/proxy-env.js") {
    res.writeHead(200, { "content-type": types[".js"], "cache-control": "no-store" });
    res.end(
      `window.API_DOCS_LOCAL_PROXY = ${JSON.stringify({
        url: `http://localhost:${port}`,
        description: `Development via the local docs proxy (same origin; forwards /api and /pos to ${backend.origin})`,
      })};\n`,
    );
    return;
  }
  let file = normalize(join(dist, path.endsWith("/") ? path + "index.html" : path));
  if (!file.startsWith(dist + sep) && file !== dist) {
    res.writeHead(403).end();
    return;
  }
  try {
    if (statSync(file).isDirectory()) file = join(file, "index.html");
    statSync(file);
  } catch {
    res.writeHead(404, { "content-type": types[".txt"] }).end("not found\n");
    return;
  }
  res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
  createReadStream(file).pipe(res);
}

http
  .createServer((req, res) => {
    if (req.url.startsWith("/api/") || req.url.startsWith("/pos/")) proxy(req, res);
    else serveStatic(req, res);
  })
  .on("error", (err) => {
    console.error(err.code === "EADDRINUSE" ? `docs: port ${port} is in use; set DOCS_PORT to another port` : `docs: ${err.message}`);
    process.exit(1);
  })
  .listen(port, "127.0.0.1", () => {
    console.log(`docs: http://localhost:${port}/  (proxy /api, /pos -> ${backend.origin})`);
  });
