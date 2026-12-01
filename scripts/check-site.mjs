// Check the built site in _site/: links, anchors, assets and the P9 page contract.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const site = "_site";
const pages = ["index.html", "browse.html", "docs.html"];
const redirects = ["icons.html", "guide.html"];
const catalog = JSON.parse(readFileSync("catalog.json", "utf8"));
const docs = new Map(
  [...pages, ...redirects].map((name) => [name, new JSDOM(readFileSync(`${site}/${name}`, "utf8")).window.document]),
);
const local = (href) => !/^(https?:|mailto:|data:)/.test(href);
// Links to the other sections of hugocxl.github.io/stack/ are checked by the root check:site.
const otherSection = (href) => href.startsWith("../");
let links = 0;

for (const [name, doc] of docs) {
  for (const a of doc.querySelectorAll("a[href]")) {
    const href = a.getAttribute("href");
    if (!local(href) || otherSection(href)) continue;
    links++;
    const [path, hash] = href.split("#");
    const target = !path || path === "./" ? (path ? "index.html" : name) : path;
    assert.ok(existsSync(`${site}/${target}`), `${name}: missing ${href}`);
    if (hash) assert.ok(docs.get(target)?.getElementById(hash), `${name}: missing anchor ${href}`);
  }
  for (const element of doc.querySelectorAll("[src], link[href]")) {
    const path = (element.getAttribute("src") || element.getAttribute("href")).split(/[?#]/)[0];
    if (local(path)) assert.ok(existsSync(`${site}/${path}`), `${name}: missing asset ${path}`);
  }
}

// The design system is either the workspace copy (in the stack monorepo) or the installed package.
const workspaceSystem = join(process.cwd(), "../design-system/system");
const pkgSystem = join(dirname(createRequire(import.meta.url).resolve("@hugocxl/design-system/package.json")), "system");
const system = existsSync(join(site, "system/grid.js")) && existsSync(workspaceSystem) ? workspaceSystem : pkgSystem;
const files = (root) =>
  readdirSync(root, { recursive: true })
    .map(String)
    .filter((path) => statSync(join(root, path)).isFile() && !path.endsWith("interface-guidelines.html"))
    .sort();
const systemFiles = files(system);
for (const required of ["ds.css", "ds.js", "theme.js"]) assert.ok(systemFiles.includes(required), `package system/${required}`);
assert.deepEqual(files(`${site}/system`), systemFiles, "_site/system matches the package file list");
for (const path of systemFiles) {
  assert.ok(readFileSync(join(system, path)).equals(readFileSync(join(site, "system", path))), `_site/system/${path} differs from the package`);
}

// Every page is a P9 page with the shared masthead and footer.
const linkList = (root) => [...root.querySelectorAll("a")].map((a) => `${a.textContent.trim()} ${a.getAttribute("href")}`);
const layouts = { "index.html": "plain", "browse.html": "plain", "docs.html": "plain" };
for (const name of pages) {
  const doc = docs.get(name);
  const body = doc.body;
  assert.ok(body.classList.contains("ds"), `${name}: body.ds`);
  assert.equal(body.dataset.layout, layouts[name], `${name}: layout`);
  assert.ok(doc.querySelector('head link[rel=stylesheet][href="system/ds.css"]'), `${name}: ds.css`);
  assert.ok(doc.querySelector('head script[src="system/theme.js"]:not([type])'), `${name}: theme.js`);
  assert.ok(doc.querySelector('head script[type=module][src="system/ds.js"]'), `${name}: ds.js`);
  assert.equal(body.firstElementChild.className, "ds-masthead", `${name}: masthead first`);
  assert.equal(body.lastElementChild.className, "ds-footer", `${name}: footer last`);
  assert.deepEqual([...doc.querySelectorAll(".ds-masthead a")].map((a) => a.getAttribute("href")), [
    "../",
    "../design-system/",
    "../components/",
    "../icons/",
    "../vectors/",
    "../sounds/",
    "../brand/",
    "https://github.com/hugocxl/stack/tree/main/icons",
  ]);
  assert.deepEqual([...doc.querySelectorAll(".ds-subnav a")].map((a) => a.getAttribute("href")), ["./", "browse.html", "docs.html"], `${name}: local nav`);
  assert.equal(doc.querySelectorAll(".ds-subnav [aria-current=page]").length, 1, `${name}: local nav current page`);
  assert.equal(doc.querySelector(".ds-masthead [aria-current]")?.getAttribute("href"), "../icons/", `${name}: current section`);
  assert.ok(doc.querySelector(".ds-masthead > button.ds-theme[data-ds-theme]"), `${name}: theme button`);
  assert.deepEqual(linkList(doc.querySelector(".ds-footer")), [
    "GitHub https://github.com/hugocxl",
    "npm https://www.npmjs.com/~hugocxl",
  ]);
  assert.ok(doc.querySelectorAll(".ds-accent, .ds-dot").length <= 2, `${name}: accent budget`);
  assert.ok(doc.querySelectorAll(".ds-button").length <= 1, `${name}: one filled button`);
  if (name !== "index.html") assert.equal(doc.querySelectorAll("main article.ds-column.ds-opening").length, 1, `${name}: one column`);
  for (const svg of doc.querySelectorAll("main svg")) {
    assert.ok(!svg.closest(".ds-accent"), `${name}: icon in accent`);
  }
}

// Home follows the stack's library recipe: hero banner, numbered sections, closer.
const home = docs.get("index.html");
const sequence = [...home.querySelector("main").children].map((el) =>
  el.matches(".ds-hero-banner") ? "hero" : el.matches(".ds-showcase") ? "showcase" : `?${el.tagName}`,
);
assert.deepEqual(sequence, ["hero", "showcase"], `home order: ${sequence}`);
const blocks = [...home.querySelector("main .ds-showcase").children].map((el) =>
  el.matches(".ds-closer") ? "closer" : el.matches(".ds-section") && el.querySelector(":scope > .ds-section-head") ? "section" : `?${el.tagName}`,
);
assert.match(blocks.join(" "), /^(section )+closer$/, `home sections: ${blocks}`);
assert.equal(home.querySelectorAll(".ds-dot").length, 1);
assert.equal(home.querySelectorAll(".ds-accent").length, 1);
assert.match(home.querySelector(".ds-meta").textContent, new RegExp(catalog.length.toLocaleString("en")));
const specimens = home.querySelectorAll(".site-specimen");
assert.equal(specimens.length, 3);
for (const specimen of specimens) assert.equal(specimen.querySelectorAll("svg").length, 24);
assert.equal(home.querySelector(".ds-button").getAttribute("href"), "browse.html");

// Docs: rendered from USAGE.md with P9 code blocks and tables.
const docsPage = docs.get("docs.html");
assert.ok(docsPage.querySelectorAll(".ds-section > h2").length >= 6);
assert.ok(docsPage.querySelectorAll(".ds-code > pre[tabindex] + button").length >= 6);
for (const table of docsPage.querySelectorAll("table")) {
  assert.ok(table.classList.contains("ds-table") && table.parentElement.matches(".ds-table-scroll[tabindex]"));
}

// Browser: every icon in the data, no id that a #name deep link could hit.
const browse = docs.get("browse.html");
const data = JSON.parse(browse.getElementById("ui-catalog").textContent);
assert.equal(data.length, catalog.length);
for (const icon of catalog) {
  assert.equal(browse.getElementById(icon.name), null, `browse.html: id collides with icon ${icon.name}`);
  for (const style of icon.styles) assert.ok(existsSync(`${site}/svg/${style}/${icon.name}.svg`), `missing svg/${style}/${icon.name}.svg`);
}

// Site CSS stays inside the design system's tokens.
const css = readFileSync("website/site.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i, "site.css: literal color");
assert.doesNotMatch(css, /box-shadow|text-shadow|gradient|font-family|font-weight|border-radius:\s*\d/i, "site.css: off-token style");
for (const [, property] of css.matchAll(/var\((--[\w-]+)/g)) assert.match(property, /^--ds-/, `site.css: ${property}`);

console.log(
  `Site verified: ${pages.length} pages, ${links} local links, ${catalog.length} icons with artwork, ${systemFiles.length} design-system files.`,
);
