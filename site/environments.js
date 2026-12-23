// Backend environments offered in the Swagger UI "Servers" list. They replace
// the top-level `servers` of openapi.yaml at page load; per-operation servers
// (payment webhook, payment-sim) stay as the spec defines them.
//
// Only environments that really exist belong here. As of 2026-12-23 the only
// one is the local docker compose stack. When a Staging or Production backend
// is deployed, add an entry with its real URL, e.g.
//   { name: "Staging", url: "https://<staging host>", note: "..." },
// That backend must allow CORS for this site's origin, or browsers will block
// "Try it out" (see README, "Try it out").
window.API_DOCS_ENVIRONMENTS = [
  {
    name: "Development",
    url: "http://localhost:8888",
    note: "Local docker compose stack (nginx). Reachable only from the machine that runs it.",
  },
];

// Environments that do not exist yet, shown in the banner so reviewers know.
window.API_DOCS_NOT_DEPLOYED = ["Staging", "Production"];
