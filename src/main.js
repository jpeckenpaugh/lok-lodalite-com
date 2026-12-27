// Entry point: load and validate content, then wire the presentation app.
import { loadContentFromUrl } from "./content/loader.js";
import { formatErrors } from "./content/validator.js";
import { createApp } from "./presentation/app.js";

function showFatal(errorText) {
  const box = document.createElement("div");
  box.className = "fatal-screen";
  const panel = document.createElement("div");
  panel.className = "fatal-box";
  const h1 = document.createElement("h1");
  h1.textContent = "Lokarta could not load its content pack";
  const p = document.createElement("p");
  p.textContent = "Fix the validation errors below, then reload the page.";
  const pre = document.createElement("pre");
  pre.textContent = errorText;
  panel.append(h1, p, pre);
  box.append(panel);
  document.body.replaceChildren(box);
}

async function boot() {
  const result = await loadContentFromUrl("./data/");
  if (result.errors.length > 0) {
    showFatal(formatErrors(result.errors));
    return;
  }
  const app = createApp({ registry: result.registry });
  app.start();
}

boot().catch((error) => {
  console.error(error);
  showFatal(String(error && error.stack ? error.stack : error));
});
