// Build the GitHub Pages site from website/ into _site/.
// Pages follow @hugocxl/design (npm). Every icon on them, the site's own and the ones on show,
// is this repository's artwork, and the docs page is docs/USAGE.md.
// Run from website/ after npm ci: npm run build:site
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { catalog, design, designFiles, glyph, icon, repo, source, styles } from "./site-artwork.mjs";

const out = "_site";
const read = (path) => readFileSync(path, "utf8");
const escape = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const number = (n) => n.toLocaleString("en-US");

// ─── Facts from the catalog ─────────────────────────────────────────────
const categories = Map.groupBy(catalog, (entry) => entry.category);
const styled = catalog.filter((entry) => styles.every((style) => entry.styles.includes(style)));
const facts = {
  count: number(catalog.length),
  ui: number(styled.length),
  brands: number(categories.get("Brands")?.length ?? 0),
  drawings: number(catalog.reduce((sum, entry) => sum + entry.styles.length, 0)),
  categories: number(categories.size),
  year: String(new Date().getFullYear()),
};

// ─── The icons on show ──────────────────────────────────────────────────
// A few from each of these categories, the shortest names first: they tend to be the plainest
// objects of the set.
const shown = [
  "Actions and status",
  "Navigation",
  "Files and folders",
  "Communication",
  "Technology and development",
  "Layout",
  "Editing and design",
  "Media",
  "Maps and travel",
  "Weather and nature",
  "Finance and commerce",
  "Brands",
];
const perCategory = 20;
const sample = (category) =>
  categories
    .get(category)
    .map((entry) => entry.name)
    .sort((a, b) => a.split("-").length - b.split("-").length || a.length - b.length || a.localeCompare(b))
    .slice(0, perCategory);
const categoryTiles = shown
  .map((category) => {
    if (!categories.has(category)) throw new Error(`No category ${category} in the catalog`);
    const entries = categories.get(category);
    const style = entries.every((entry) => entry.styles.includes("duotone")) ? "duotone" : entries[0].styles[0];
    return [
      `    <section class="ds-tile" data-span="4">`,
      `      <h2>${escape(category)}</h2>`,
      `      <ul class="ds-list"><li>${sample(category).map((name) => glyph(name, style, 24)).join(" ")}</li></ul>`,
      `      <p class="ds-footnote">${number(entries.length)} icons</p>`,
      `    </section>`,
    ].join("\n");
  })
  .join("\n");

// One icon in every style across the sizes people use most.
const sizes = [16, 20, 24, 32, 48];
const sizeTable = (name) =>
  [
    '<div class="ds-table-scroll" tabindex="0"><table class="ds-table">',
    `<thead><tr><th scope="col">Style</th>${sizes.map((size) => `<th scope="col">${size}</th>`).join("")}</tr></thead>`,
    "<tbody>",
    ...styles.map(
      (style) =>
        `<tr><th scope="row">${style[0].toUpperCase()}${style.slice(1)}</th>${sizes.map((size) => `<td>${glyph(name, style, size)}</td>`).join("")}</tr>`,
    ),
    "</tbody></table></div>",
  ].join("");

// ─── Docs: docs/USAGE.md as the prose column ────────────────────────────
const slug = (heading) =>
  heading
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s/g, "-");
// Links in USAGE.md are relative to docs/; on the site they point at the files on GitHub.
const github = (href) => {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const path = new URL(href, "file:///docs/").pathname.slice(1);
  return `https://github.com/hugocxl/icons/${path.endsWith("/") ? "tree" : "blob"}/main/${path}`;
};
const inline = (text) =>
  escape(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => `<a href="${github(href)}">${label}</a>`);
function usage(markdown) {
  const lines = markdown.split("\n");
  const title = lines.shift().replace(/^# /, "");
  const blocks = [];
  let section = { heading: null, body: [] };
  const sections = [section];
  while (lines.length) {
    const line = lines.shift();
    if (line.startsWith("## ")) sections.push((section = { heading: line.slice(3), body: [] }));
    else if (line.startsWith("```")) {
      const code = [];
      while (!lines[0].startsWith("```")) code.push(lines.shift());
      lines.shift();
      section.body.push(`<div class="ds-code"><pre tabindex="0"><code>${escape(code.join("\n"))}</code></pre><button type="button">Copy</button></div>`);
    } else if (line.startsWith("|")) {
      const rows = [line];
      while (lines[0]?.startsWith("|")) rows.push(lines.shift());
      const cells = (row) => row.slice(1, -1).split("|").map((cell) => inline(cell.trim()));
      const [head, , ...body] = rows;
      section.body.push(
        `<div class="ds-table-scroll" tabindex="0"><table class="ds-table"><thead><tr>${cells(head).map((cell) => `<th scope="col">${cell}</th>`).join("")}</tr></thead><tbody>${body.map((row) => `<tr>${cells(row).map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`,
      );
    } else if (line.trim()) {
      const paragraph = [line];
      while (lines[0]?.trim() && !/^(#|```|\|)/.test(lines[0])) paragraph.push(lines.shift());
      section.body.push(`<p>${inline(paragraph.join(" "))}</p>`);
    }
  }
  for (const { heading, body } of sections) {
    const open = heading ? `<section class="ds-section" id="${slug(heading)}">\n        <h2>${inline(heading)}</h2>` : '<section class="ds-section">';
    blocks.push(`      ${open}\n        ${body.join("\n        ")}\n      </section>`);
  }
  return { title, html: blocks.join("\n") };
}
const docs = usage(read(join(repo, "docs/USAGE.md")));

// ─── Templates ──────────────────────────────────────────────────────────
const partial = (name) => read(`partials/${name}.html`).replace(/\n$/, "");
function render(template, values, page) {
  const html = template
    .replace(/\{\{head ((?:[^{}]|\{\{\w+\}\})*)\}\}/, (_, args) => {
      const attributes = Object.fromEntries([...args.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
      return partial("head").replace(/\{\{(\w+)\}\}/g, (__, key) => attributes[key] ?? "");
    })
    .replace("{{masthead}}", partial("masthead").replace(`<a href="${page}">`, `<a href="${page}" aria-current="page">`))
    .replace("{{footer}}", partial("footer"))
    .replace(/\{\{icon ([\w-]+)\}\}/g, (_, name) => icon(name))
    .replace(/\{\{glyphs (\w+) (\d+) ([\w -]+)\}\}/g, (_, style, size, names) =>
      names.trim().split(/\s+/).map((name) => glyph(name, style, Number(size))).join(" "),
    )
    .replace(/\{\{sizes ([\w-]+)\}\}/g, (_, name) => sizeTable(name))
    .replace(/\{\{([\w-]+)\}\}/g, (match, key) => (key in values ? values[key] : match));
  const unknown = html.match(/\{\{[^}]*\}\}/);
  if (unknown) throw new Error(`Unknown template value ${unknown[0]}`);
  return html;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/design`, { recursive: true });
for (const file of designFiles) cpSync(join(design, file), `${out}/design/${file}`);
writeFileSync(`${out}/favicon.svg`, source("shapes", "solid"));

const values = { ...facts, categoryTiles, docsTitle: escape(docs.title), usage: docs.html };
const pages = readdirSync(".").filter((name) => name.endsWith(".html"));
for (const page of pages) writeFileSync(`${out}/${page}`, render(read(page), values, page));
writeFileSync(`${out}/.nojekyll`, "");
console.log(`Built the Icons site: ${pages.length} pages, ${facts.count} icons in the catalog, ${shown.length} categories on show.`);
