// Swagger UI configuration. Loads openapi.json (built from openapi.yaml),
// applies the environments from environments.js and renders the page.
(async function () {
  const banner = document.getElementById("env-banner");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  let spec;
  try {
    const res = await fetch("openapi.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    spec = await res.json();
  } catch (err) {
    document.getElementById("swagger-ui").innerHTML =
      `<p class="load-error">Could not load openapi.json (${esc(err.message)}). Serve the built site (npm run build) over HTTP; file:// pages cannot fetch it.</p>`;
    return;
  }

  // Servers: the local docs proxy first (only under `npm run serve`), then the configured environments.
  const servers = [];
  const proxy = window.API_DOCS_LOCAL_PROXY;
  if (proxy) servers.push({ url: window.location.origin, description: proxy.description });
  for (const env of window.API_DOCS_ENVIRONMENTS || []) {
    servers.push({ url: env.url, description: `${env.name}: ${env.note || ""}`.trim() });
  }
  if (servers.length > 0) spec.servers = servers;

  // Banner: environments and build info.
  const rows = servers
    .map((s) => `<li><code>${esc(s.url)}</code> ${esc(s.description || "")}</li>`)
    .join("");
  const missing = (window.API_DOCS_NOT_DEPLOYED || []).join(", ");
  let build = "";
  try {
    const info = await (await fetch("build-info.json", { cache: "no-cache" })).json();
    build = `API ${esc(info.apiVersion)} · Swagger UI ${esc(info.swaggerUi)} · commit ${esc(String(info.commit).slice(0, 7))} · built ${esc(info.builtAt)}`;
  } catch {
    /* build-info.json is optional */
  }
  const tryNote = proxy
    ? "Try it out goes through the local docs proxy, so the backend needs no CORS."
    : "Try it out calls the selected backend straight from your browser. The backend does not send CORS headers yet, so the browser blocks these calls from this site; run the docs locally with <code>npm start</code> to use the same-origin proxy (see README).";
  banner.innerHTML =
    `<strong>Bus Ticketing API documentation</strong> · <a href="openapi.yaml" download>openapi.yaml</a> · <a href="openapi.json" download>openapi.json</a>` +
    (build ? `<span class="build">${build}</span>` : "") +
    `<ul>${rows}</ul>` +
    (missing ? `<p>${esc(missing)}: not deployed yet, so no server is listed for them.</p>` : "") +
    `<p>${tryNote} The payment webhook runs only on the docker network; payment-sim is on host loopback port 8090 without CORS, so neither can be called from this page.</p>`;

  window.ui = SwaggerUIBundle({
    spec,
    dom_id: "#swagger-ui",
    deepLinking: true,
    docExpansion: "list",
    defaultModelsExpandDepth: 0,
    defaultModelExpandDepth: 3,
    displayRequestDuration: true,
    filter: true,
    showExtensions: true,
    tryItOutEnabled: false,
    persistAuthorization: false,
    validatorUrl: null,
    presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
    plugins: [SwaggerUIBundle.plugins.DownloadUrl],
    layout: "BaseLayout",
  });
})();
