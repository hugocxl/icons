// Check the built site in _site/: links, anchors, assets, the artwork and @hugocxl/design's page
// contract. A small HTML tree parser is enough for the pages build-site.mjs writes.
// Run from website/ after npm run build:site.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { catalog, design, designFiles, glyph, icon, repo } from "./site-artwork.mjs";

const site = "_site";
const pages = ["index.html", "docs.html"];
const year = String(new Date().getFullYear());

// ─── A minimal HTML tree ────────────────────────────────────────────────
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
function parse(html) {
  const root = { tag: "#root", attrs: {}, children: [], parent: null };
  let node = root;
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>|<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/gi;
  const attributes = (text = "") =>
    Object.fromEntries([...text.matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)].map((m) => [m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? ""]));
  for (const m of html.matchAll(re)) {
    if (m[1]) node.children.push({ tag: m[1].toLowerCase(), attrs: attributes(m[2]), children: [{ text: m[3] }], parent: node });
    else if (m[5] && m[4]) {
      const tag = m[5].toLowerCase();
      let open = node;
      while (open && open.tag !== tag) open = open.parent;
      assert.ok(open, `unexpected </${tag}>`);
      node = open.parent;
    } else if (m[5]) {
      const element = { tag: m[5].toLowerCase(), attrs: attributes(m[6]), children: [], parent: node };
      node.children.push(element);
      if (!m[7] && !VOID.has(element.tag)) node = element;
    } else if (m[8]) node.children.push({ text: m[8] });
  }
  assert.equal(node, root, "unclosed elements");
  return root;
}
const elements = (node) => (node.children ?? []).filter((child) => child.tag);
const all = (node) => elements(node).flatMap((child) => [child, ...all(child)]);
const has = (element, name) => (element.attrs?.class ?? "").split(/\s+/).includes(name);
const text = (node) => (node.text !== undefined ? node.text : (node.children ?? []).map(text).join(""));
const find = (node, test) => all(node).filter(test);

// _site/design holds @hugocxl/design's stylesheet and scripts verbatim; the site has no CSS,
// fonts or sounds of its own.
assert.deepEqual(readdirSync(`${site}/design`).sort(), [...designFiles].sort(), "design: files");
for (const file of designFiles) {
  assert.ok(readFileSync(join(design, file)).equals(readFileSync(`${site}/design/${file}`)), `design/${file} differs from @hugocxl/design`);
}
assert.deepEqual(
  readdirSync(site, { recursive: true }).map(String).filter((path) => /\.(woff2?|ttf|otf|mp3|wav|ogg|css)$/.test(path) && path !== "design/design.css"),
  [],
  "no fonts, sounds or extra stylesheets",
);

// Every svg is either a site icon or an icon on show, and exactly this repository's artwork.
const sources = new Map(pages.map((name) => [name, readFileSync(`${site}/${name}`, "utf8")]));
const names = new Set(catalog.map((entry) => entry.name));
let shown = 0;
for (const [name, html] of sources) {
  assert.doesNotMatch(html, /\sstyle=|<style/i, `${name}: no CSS of its own`);
  const icons = [...html.matchAll(/<svg class="ds-icon" data-icon="([\w-]+)"[\s\S]*?<\/svg>/g)];
  const glyphs = [...html.matchAll(/<svg data-glyph="([\w-]+)" data-style="(\w+)" width="(\d+)"[\s\S]*?<\/svg>/g)];
  assert.equal(icons.length + glyphs.length, html.match(/<svg\b/g)?.length ?? 0, `${name}: svg that is neither a site icon nor an icon on show`);
  for (const [markup, artwork] of icons) assert.equal(markup, icon(artwork), `${name}: icon ${artwork} differs from icons/`);
  for (const [markup, artwork, style, size] of glyphs) {
    assert.ok(names.has(artwork), `${name}: ${artwork} is not in the catalog`);
    assert.equal(markup, glyph(artwork, style, Number(size)), `${name}: ${style} ${artwork} differs from icons/`);
  }
  shown += glyphs.length;
}

const docs = new Map(pages.map((name) => [name, parse(sources.get(name))]));
const ids = (doc) => new Set(all(doc).map((el) => el.attrs.id).filter(Boolean));
const local = (href) => !/^(https?:|mailto:|data:)/.test(href);
let links = 0;

for (const [name, doc] of docs) {
  for (const a of find(doc, (el) => el.tag === "a")) {
    const href = a.attrs.href;
    assert.ok(href, `${name}: link without href`);
    if (!local(href)) {
      // Links into this repository name files that exist.
      const file = href.match(/^https:\/\/github\.com\/hugocxl\/icons\/(?:blob|tree)\/main\/([^#]+)/)?.[1];
      if (file) assert.ok(existsSync(join(repo, file)), `${name}: ${href} names a file that is not in the repository`);
      continue;
    }
    links++;
    const [path, hash] = href.split("#");
    const target = !path ? name : path === "./" ? "index.html" : path;
    assert.ok(existsSync(`${site}/${target}`), `${name}: missing ${href}`);
    if (hash) assert.ok(docs.has(target) && ids(docs.get(target)).has(hash), `${name}: missing anchor ${href}`);
  }
  for (const el of find(doc, (el) => el.attrs.src || (el.tag === "link" && el.attrs.href))) {
    const path = (el.attrs.src || el.attrs.href).split(/[?#]/)[0];
    if (local(path)) assert.ok(existsSync(`${site}/${path}`), `${name}: missing asset ${path}`);
  }
  const allIds = all(doc).map((el) => el.attrs.id).filter(Boolean);
  assert.equal(new Set(allIds).size, allIds.length, `${name}: duplicate id`);

  // A plain design-system page: theme.js in the head, masthead, main, footer.
  const head = find(doc, (el) => el.tag === "head")[0];
  const body = find(doc, (el) => el.tag === "body")[0];
  assert.ok(find(head, (el) => el.tag === "link" && el.attrs.rel === "stylesheet" && el.attrs.href === "design/design.css").length, `${name}: design.css`);
  assert.ok(find(head, (el) => el.tag === "script" && el.attrs.src === "design/theme.js" && !el.attrs.type).length, `${name}: theme.js`);
  assert.ok(find(head, (el) => el.tag === "script" && el.attrs.src === "design/design.js" && el.attrs.type === "module").length, `${name}: design.js`);
  assert.equal(find(head, (el) => el.tag === "title").length, 1, `${name}: title`);
  assert.ok(has(body, "ds") && body.attrs["data-layout"] === "plain", `${name}: body.ds plain`);
  const [first, ...rest] = elements(body);
  assert.ok(first.tag === "header" && has(first, "ds-masthead"), `${name}: masthead first`);
  assert.deepEqual(rest.map((el) => el.tag), ["main", "footer"], `${name}: body is masthead, main, footer`);
  assert.ok(has(rest[1], "ds-footer"), `${name}: footer`);

  // Masthead: the wordmark, Docs, GitHub and npm with icons, the theme button.
  const linkList = (root) => find(root, (el) => el.tag === "a").map((a) => `${text(a).trim()} ${a.attrs.href}`);
  assert.deepEqual(elements(first).map((el) => el.tag), ["a", "nav", "button"], `${name}: masthead order`);
  assert.ok(has(elements(first)[0], "ds-wordmark"), `${name}: wordmark`);
  assert.deepEqual(linkList(first), [
    "Icons ./",
    "Docs docs.html",
    "GitHub https://github.com/hugocxl/icons",
    "npm https://www.npmjs.com/package/@hugocxl/icons",
  ]);
  for (const item of elements(elements(first)[1])) {
    assert.ok(item.tag === "a" && has(elements(item)[0], "ds-icon") && item.children[0].tag === "svg", `${name}: nav item ${text(item)} starts with an icon`);
  }
  const current = find(first, (el) => el.attrs["aria-current"] === "page").map((el) => el.attrs.href);
  assert.deepEqual(current, name === "index.html" ? [] : [name], `${name}: current nav item`);
  const theme = elements(first).at(-1);
  assert.ok(has(theme, "ds-theme") && "data-ds-theme" in theme.attrs && theme.attrs["aria-label"], `${name}: theme button`);
  assert.equal(elements(theme)[0]?.attrs["data-icon"], "contrast", `${name}: theme icon`);

  // The generic @hugocxl footer.
  const footer = rest[1];
  assert.equal(text(elements(footer)[0]).trim(), `© ${year} Hugo Corta`, `${name}: footer copyright`);
  assert.deepEqual(linkList(footer), ["GitHub https://github.com/hugocxl", "npm https://www.npmjs.com/~hugocxl"], `${name}: footer links`);

  // One accent phrase at most, one filled button per row, no symbols or emoji as icons.
  assert.ok(find(doc, (el) => has(el, "ds-accent")).length <= 1, `${name}: accent budget`);
  for (const row of find(doc, (el) => has(el, "ds-actions"))) {
    assert.ok(elements(row).filter((el) => has(el, "ds-button")).length <= 1, `${name}: one light pill per row`);
  }
  const words = text(body).replace(`© ${year} Hugo Corta`, "");
  assert.doesNotMatch(words, /[←-⇿⌀-⏿■-◿☀-➿⬀-⯿]|\p{Extended_Pictographic}/u, `${name}: symbol or emoji used as an icon`);
  assert.doesNotMatch(words, /!(\s|$)|\b(seamless|blazing|robust|leverage|simply)\b/i, `${name}: voice`);
  for (const svg of find(body, (el) => el.tag === "svg" && has(el, "ds-icon"))) {
    assert.equal(svg.attrs["aria-hidden"], "true", `${name}: site icons are decorative`);
  }
  for (const svg of find(body, (el) => el.tag === "svg" && el.attrs["data-glyph"])) {
    assert.ok(svg.attrs.role === "img" && svg.attrs["aria-label"], `${name}: icons on show are named`);
  }
  for (const button of find(body, (el) => el.tag === "button")) {
    assert.ok(text(button).trim() || button.attrs["aria-label"], `${name}: button without a name`);
  }
  for (const table of find(body, (el) => el.tag === "table")) {
    assert.ok(has(table, "ds-table") && has(table.parent, "ds-table-scroll") && table.parent.attrs.tabindex === "0", `${name}: table wrapper`);
  }
  for (const pre of find(body, (el) => el.tag === "pre")) {
    assert.ok(has(pre.parent, "ds-code") && pre.attrs.tabindex === "0", `${name}: code block`);
  }
}

// ─── Home: cards (ds-bento) ─────────────────────────────────────────────
const home = docs.get("index.html");
const [bento] = elements(find(home, (el) => el.tag === "main")[0]);
assert.ok(bento.tag === "div" && has(bento, "ds-bento"), "home: main holds the ds-bento");
const parts = elements(bento);
assert.ok(parts.every((el) => has(el, "ds-tile") || has(el, "ds-section") || has(el, "ds-cta")), "home: only tiles, sections and the closing row");
const [hero] = parts;
assert.ok(has(hero, "ds-tile") && hero.attrs["data-kind"] === "hero", "home: hero tile first");
assert.match(text(find(hero, (el) => el.tag === "h1")[0]), new RegExp(`^Icons\\. ${catalog.length.toLocaleString("en-US")} rounded icons`), "home: headline count from the catalog");
for (const tile of parts.filter((el) => has(el, "ds-tile"))) {
  assert.ok(!tile.attrs["data-span"] || ["3", "4", "5", "6", "7", "8", "9", "12"].includes(tile.attrs["data-span"]), "home: tile span");
}
const tones = parts.filter((el) => ["aurora", "meadow", "peach"].includes(el.attrs["data-tone"]));
assert.ok(tones.length <= 2, "home: pastel tones stay scarce");
for (const section of parts.filter((el) => has(el, "ds-section") && el.attrs.id)) {
  assert.equal(elements(section)[0]?.tag, "h2", "home: section heading");
}
for (const style of ["duotone", "solid", "stroke"]) {
  assert.ok(find(home, (el) => el.attrs["data-style"] === style).length, `home: shows ${style}`);
}
assert.ok(new Set(find(home, (el) => el.attrs["data-glyph"]).map((el) => el.attrs.width)).size >= 4, "home: icons at several sizes");
for (const id of ["react", "react-native", "swift", "javascript"]) assert.ok(ids(home).has(id), `home: ${id} usage`);

// ─── Docs: docs/USAGE.md in the prose column ────────────────────────────
const article = find(docs.get("docs.html"), (el) => el.tag === "article");
assert.equal(article.length, 1, "docs: one article");
assert.ok(has(article[0], "ds-column") && has(article[0], "ds-opening"), "docs: ds-column ds-opening");
const sequence = elements(article[0]).map((el) => (has(el, "ds-title") ? "title" : has(el, "ds-meta") ? "meta" : has(el, "ds-section") ? "section" : `?${el.tag}`));
assert.match(sequence.join(" "), /^title meta section( section)+$/, `docs recipe: ${sequence.join(" ")}`);
const headings = [...readFileSync(join(repo, "docs/USAGE.md"), "utf8").matchAll(/^## (.+)$/gm)].map((m) => m[1]);
assert.deepEqual(find(article[0], (el) => el.tag === "h2").map((h2) => text(h2)), headings, "docs: one section per USAGE.md heading");

console.log(`Site verified: ${pages.length} pages, ${links} local links, ${shown} icons on show from this repository.`);
