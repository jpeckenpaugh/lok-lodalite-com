// Node-side content reader shared by the validator CLI and tests.
import fs from "node:fs";
import path from "node:path";
import { buildRegistry } from "../src/content/schema.js";
import { validateContent, formatErrors } from "../src/content/validator.js";

/**
 * Read data/manifest.json and every listed section from disk.
 * @param {string} rootDir repository root
 */
export function readContentFromDisk(rootDir = process.cwd()) {
  const dataDir = path.join(rootDir, "data");
  const errors = [];
  const sections = {};
  let manifest = null;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(dataDir, "manifest.json"), "utf8"));
    sections.manifest = manifest;
  } catch (error) {
    errors.push({
      file: "data/manifest.json",
      section: "manifest",
      id: null,
      field: null,
      message: `unable to read manifest: ${error.message}`,
    });
    return { manifest, sections, registry: buildRegistry({}), errors };
  }
  const fileList = Array.isArray(manifest?.files) ? manifest.files : [];
  for (const name of fileList) {
    if (typeof name !== "string" || !/^[a-z][a-zA-Z0-9]*$/.test(name)) {
      errors.push({
        file: "data/manifest.json",
        section: "manifest",
        id: null,
        field: "files",
        message: `invalid section name "${name}"`,
      });
      continue;
    }
    try {
      sections[name] = JSON.parse(fs.readFileSync(path.join(dataDir, `${name}.json`), "utf8"));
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

export function loadRegistryFromDisk(rootDir = process.cwd()) {
  const result = readContentFromDisk(rootDir);
  if (result.errors.length > 0) {
    throw new Error(`Invalid content pack:\n${formatErrors(result.errors)}`);
  }
  return result.registry;
}
