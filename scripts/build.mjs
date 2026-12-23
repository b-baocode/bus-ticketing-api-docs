// Builds the static site into dist/: the page, its config, Swagger UI from
// node_modules, openapi.yaml as written and openapi.json converted from it.
// openapi.yaml is the only source; never edit dist/ by hand.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { load as loadYaml } from "js-yaml";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const require = createRequire(import.meta.url);
const swaggerDir = dirname(require.resolve("swagger-ui-dist/package.json"));

const fail = (msg) => {
  console.error(`build: ${msg}`);
  process.exit(1);
};

const specText = readFileSync(join(root, "openapi.yaml"), "utf8");
let spec;
try {
  spec = loadYaml(specText);
} catch (err) {
  fail(`openapi.yaml does not parse: ${err.message}`);
}
if (!/^3\./.test(String(spec?.openapi))) fail("openapi.yaml is not an OpenAPI 3.x document");
const operations = Object.values(spec.paths ?? {}).flatMap((item) =>
  Object.keys(item).filter((k) => ["get", "put", "post", "delete", "patch", "head", "options"].includes(k)),
);
if (operations.length === 0) fail("openapi.yaml has no operations");

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, "vendor", "swagger-ui"), { recursive: true });
cpSync(join(root, "site"), dist, { recursive: true });
for (const f of ["swagger-ui.css", "swagger-ui-bundle.js", "swagger-ui-standalone-preset.js", "favicon-32x32.png", "LICENSE"]) {
  cpSync(join(swaggerDir, f), join(dist, "vendor", "swagger-ui", f));
}
writeFileSync(join(dist, "openapi.yaml"), specText);
writeFileSync(join(dist, "openapi.json"), JSON.stringify(spec, null, 2) + "\n");

let commit = process.env.GITHUB_SHA || process.env.COMMIT_REF || process.env.CF_PAGES_COMMIT_SHA || "";
if (!commit) {
  try {
    commit = execSync("git rev-parse HEAD", { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    commit = "unknown";
  }
}
const info = {
  apiVersion: spec.info?.version ?? "",
  swaggerUi: JSON.parse(readFileSync(join(swaggerDir, "package.json"), "utf8")).version,
  commit,
  builtAt: new Date().toISOString(),
};
writeFileSync(join(dist, "build-info.json"), JSON.stringify(info, null, 2) + "\n");
console.log(`build: ${operations.length} operations, ${Object.keys(spec.paths).length} paths -> dist/ (${JSON.stringify(info)})`);
