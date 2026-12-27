// Browser content loader. Fetches manifest + section JSON files from ./data/.
// The fetch implementation is injectable so the loader is testable without DOM/browser globals.
import { buildRegistry } from "./schema.js";
import { validateContent } from "./validator.js";

function manifestError(message, file = "data/manifest.json") {
  return { file, section: "manifest", id: null, field: null, message };
}

/**
 * Load and validate the content pack over HTTP.
 * @param {string} baseUrl directory URL ending with "/"
 * @param {{fetchImpl?: typeof fetch}} [options]
 */
export async function loadContentFromUrl(baseUrl = "./data/", options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const sections = {};
  if (typeof fetchImpl !== "function") {
    return {
      manifest: null,
      sections,
      registry: buildRegistry({}),
      errors: [manifestError("no fetch implementation available")],
    };
  }
  async function fetchJson(url) {
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
    return res.json();
  }
  let manifest;
  try {
    manifest = await fetchJson(`${baseUrl}manifest.json`);
    sections.manifest = manifest;
  } catch (error) {
    return {
      manifest: null,
      sections,
      registry: buildRegistry({}),
      errors: [manifestError(`unable to load manifest: ${error.message}`)],
    };
  }
  const fileList = Array.isArray(manifest?.files) ? manifest.files : [];
  const errors = [];
  for (const name of fileList) {
    if (typeof name !== "string" || !/^[a-z][a-zA-Z0-9]*$/.test(name)) {
      errors.push(manifestError(`invalid section name "${name}" in files`));
      continue;
    }
    try {
      sections[name] = await fetchJson(`${baseUrl}${name}.json`);
    } catch (error) {
      errors.push({
        file: `data/${name}.json`,
        section: name,
        id: null,
        field: null,
        message: `unable to load section: ${error.message}`,
      });
    }
  }
  const validationErrors = validateContent(sections);
  return {
    manifest,
    sections,
    registry: buildRegistry(sections),
    errors: [...errors, ...validationErrors],
  };
}
