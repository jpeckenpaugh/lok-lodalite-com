#!/usr/bin/env node
// Content validator CLI: node tools/validate-content.mjs
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readContentFromDisk } from "./content-loader.mjs";
import { formatErrors } from "../src/content/validator.js";
import { COLLECTION_SECTIONS } from "../src/content/schema.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { sections, errors } = readContentFromDisk(rootDir);

if (errors.length > 0) {
  console.error(`Content validation failed (${errors.length} error${errors.length === 1 ? "" : "s"}):`);
  console.error(formatErrors(errors));
  process.exit(1);
}

const counts = COLLECTION_SECTIONS.map((section) => {
  const count = Array.isArray(sections[section]) ? sections[section].length : 0;
  return `${section}=${count}`;
});
console.log(`Content OK: 0 errors (${counts.join(", ")})`);
