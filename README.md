# Bus Ticketing API documentation

**Live site:** https://b-baocode.github.io/bus-ticketing-api-docs/ (GitHub Pages, deployed from `main` by `.github/workflows/docs.yml`)

A static Swagger UI site for the Bus Ticketing API. It is separate from the Go
backend: it needs no Go server to build or view, and deploying it never deploys
the backend. Anyone with the URL can read every endpoint, request and response
schema and JSON example while the backend is off.

## Contents

| Path | What it is |
|---|---|
| `openapi.yaml` | The OpenAPI 3.0.3 specification. **The only source:** edit this file, nothing else. |
| `site/index.html` | The page that loads Swagger UI. |
| `site/swagger-config.js` | Swagger UI configuration: loads `openapi.json`, applies the environments, renders the banner. |
| `site/environments.js` | The backend environments offered for "Try it out". |
| `site/_headers`, `site/robots.txt` | Response headers (Netlify and Cloudflare Pages) and a no-index rule. |
| `scripts/build.mjs` | Builds `dist/`: the page, Swagger UI from npm, `openapi.yaml`, and `openapi.json` converted from it. |
| `scripts/serve.mjs` | Local preview with a same-origin proxy to the backend. |
| `.github/workflows/docs.yml` | CI: lint and build on every pull request; deploy to GitHub Pages on `main`. |
| `netlify.toml` | Netlify build settings. |

`dist/` and `node_modules/` are generated and not committed.

## Run locally

Requires Node.js 20 or later (CI uses 22, see `.nvmrc`).

```bash
npm ci          # swagger-ui-dist and js-yaml, pinned in package-lock.json
npm run lint    # validates openapi.yaml with Redocly CLI (warnings do not fail)
npm start       # builds dist/ and serves it on http://localhost:8765
```

`DOCS_PORT` changes the port. `BACKEND_URL` (default `http://localhost:8888`)
changes where the proxy sends requests.

Any static web server works for `dist/` too, for example
`python -m http.server 8765 --directory dist`. Opening `dist/index.html`
straight from disk does not work, because a `file://` page cannot fetch
`openapi.json`.

## Try it out

"Try it out" sends real requests from the browser to the server selected in
the **Servers** list. Nothing is simulated: with no backend running, requests
fail.

| Environment | Base URL | Status |
|---|---|---|
| Development (local docker compose, nginx) | `http://localhost:8888` | Exists. Start it from the backend repo with `docker compose up -d --build`. |
| Development via the docs proxy | the docs page's own origin | Only under `npm start` / `npm run serve`. |
| Staging | none | Not deployed. |
| Production | none | Not deployed. |

**CORS.** The backend sends no `Access-Control-Allow-*` headers (checked
2026-12-23: a preflight `OPTIONS` answers 405). Browsers therefore block
"Try it out" calls from a page on another origin, which includes the deployed
site and any plain static server. Two ways to call the backend:

1. Run the docs with `npm start`. `scripts/serve.mjs` forwards `/api/` and
   `/pos/` to `BACKEND_URL`, so the calls stay same-origin and need no CORS.
   It listens on 127.0.0.1 only.
2. Add CORS to the backend (nginx or app-api), allowing the docs origin, the
   `Authorization`, `Content-Type`, `Idempotency-Key` and `X-Sim-Outcome`
   request headers, and exposing `X-Request-ID` and `Retry-After`. That is a backend change and is not part of this repository.
   A deployed site on `https://` calling `http://localhost` is also subject
   to the browser's private network access rules.

The payment webhook (`/internal/payments/webhook`) is reachable only on the
docker network. payment-sim is not behind nginx; docker compose publishes it
on host loopback `127.0.0.1:8090` for manual tests with curl (it has no CORS
either, so browsers block calls to it from this page). POS scans
(`POST /pos/v1/scans`) authenticate with `X-POS-Device` plus the device's API
key as a bearer token.

To add a Staging or Production backend once it exists, add its real URL to
`site/environments.js` and remove it from `API_DOCS_NOT_DEPLOYED`.

## Update the documentation

1. Branch, edit `openapi.yaml`, run `npm run lint` and `npm start` to check.
2. Open a pull request: CI lints and builds it.
3. Merge to `main`: CI builds and deploys the site. The banner shows the
   commit and build time of what is live.

The spec describes the backend repository's code. When an endpoint changes
there, update `openapi.yaml` in the same piece of work.

## Deploy

Every option publishes only `dist/`. The build is `npm run build` (Netlify and
Cloudflare Pages run `npm install` first on their own).

### GitHub Pages (configured)

1. Push this repository to GitHub.
2. Settings → Pages → Build and deployment → Source: **GitHub Actions**.
3. Push to `main` (or run the `docs` workflow by hand). The workflow's
   `deploy` job prints the URL, normally
   `https://<owner>.github.io/<repository>/`.

On GitHub Free, Pages works only for public repositories, and a Pages site
is public on every plan except Enterprise Cloud, where access can be limited
to organisation members.

### Netlify

New site → Import from Git → pick this repository. `netlify.toml` already sets
the build command (`npm run build`), the publish directory (`dist`) and Node
22. Site settings → Access control can add password protection on paid plans.

### Cloudflare Pages

Workers & Pages → Create → Pages → Connect to Git → pick this repository.
Framework preset: None. Build command: `npm run build`. Build output
directory: `dist`. Environment variable `NODE_VERSION` = `22`. To limit who
can open it, put the site behind Cloudflare Access (Zero Trust).

## Access

The page carries `noindex` and `robots.txt` disallows crawling, but a URL on
any of these hosts is reachable by anyone who has it unless the host's access
control is turned on. The spec contains no credentials: examples use
placeholders such as `<hmac-sha256-base64url>` for token signatures,
`<43-character base64url refresh token>` and `user@example.com`.
