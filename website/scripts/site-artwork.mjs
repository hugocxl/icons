// The icons on the site come from this repository's own artwork (icons/), so the site always
// shows what the current commit ships, not the last npm release. The catalog is the generated
// packages/icons/dist/catalog.json. The design files come from @hugocxl/design on npm.
// Shared by build-site.mjs and check-site.mjs.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const repo = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const catalog = JSON.parse(readFileSync(join(repo, "packages/icons/dist/catalog.json"), "utf8"));
export const styles = ["duotone", "solid", "stroke"];

// Duotone is the default artwork in icons/; Solid and Stroke live in icons/styles/<style>/.
export const source = (name, style = "duotone") =>
  readFileSync(join(repo, style === "duotone" ? `icons/${name}.svg` : `icons/styles/${style}/${name}.svg`), "utf8");

const inner = (svg) =>
  svg
    .trim()
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>$/, "")
    .replace(/>\s+</g, "><")
    .trim();

// Site chrome: a Stroke icon before words, as @hugocxl/design asks (1em, in ink).
export const icon = (name) =>
  `<svg class="ds-icon" data-icon="${name}" viewBox="0 0 16 16" fill="none" aria-hidden="true">${inner(source(name, "stroke"))}</svg>`;

// The product on show: an icon in one style at one size, sized by its attributes the way the
// React and React Native components size it, and named for screen readers.
export const glyph = (name, style, size) =>
  `<svg data-glyph="${name}" data-style="${style}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" role="img" aria-label="${name.replaceAll("-", " ")}">${inner(source(name, style))}</svg>`;

// The files the site serves from @hugocxl/design, copied into _site/design/.
export const design = join(dirname(createRequire(import.meta.url).resolve("@hugocxl/design/package.json")), "dist");
export const designFiles = ["design.css", "theme.js", "design.js"];
