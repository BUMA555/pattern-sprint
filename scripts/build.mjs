import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { locales, supportedLocales } from "../src/locales.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = path.join(root, "dist");
const basePath = normalizeBase(process.env.BASE_PATH ?? "/");
const origin = (process.env.SITE_ORIGIN ?? "https://buma555.github.io").replace(/\/+$/, "");
const siteRoot = `${origin}${basePath}`;
const template = await readFile(path.join(root, "index.html"), "utf8");

if (path.resolve(dist) !== path.join(root, "dist") || !path.resolve(dist).startsWith(`${path.resolve(root)}${path.sep}`)) {
  throw new Error(`Refusing to clear output outside project directory: ${dist}`);
}
await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, "assets"), { recursive: true });
await cp(path.join(root, "src", "main.js"), path.join(dist, "assets", "main.js"));
await cp(path.join(root, "src", "locales.js"), path.join(dist, "assets", "locales.js"));
await cp(path.join(root, "src", "styles.css"), path.join(dist, "assets", "styles.css"));
await cp(path.join(root, "src", "favicon.svg"), path.join(dist, "assets", "favicon.svg"));
await cp(path.join(root, "src", "og-card.png"), path.join(dist, "assets", "og-card.png"));

for (const locale of supportedLocales) {
  const page = renderPage(locale, "../");
  const localeDir = path.join(dist, locale);
  await mkdir(localeDir, { recursive: true });
  await writeFile(path.join(localeDir, "index.html"), page, "utf8");
  if (locale === "en") {
    await writeFile(path.join(dist, "index.html"), renderPage(locale, "./"), "utf8");
  }
}

const alternates = supportedLocales.map((locale) =>
  `<xhtml:link rel="alternate" hreflang="${locale}" href="${escapeXml(`${siteRoot}${locale}/`)}" />`
).join("");
const urls = supportedLocales.map((locale) =>
  `  <url><loc>${escapeXml(`${siteRoot}${locale}/`)}</loc>${alternates}</url>`
).join("\n");
await writeFile(path.join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`, "utf8");
await writeFile(path.join(dist, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${siteRoot}sitemap.xml\n`, "utf8");
await writeFile(path.join(dist, ".nojekyll"), "", "utf8");
await writeFile(path.join(dist, "404.html"), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="0;url=${escapeAttribute(`${basePath}en/`)}">
<title>Page not found | Pattern Sprint</title></head>
<body><p>Page not found. <a href="${escapeAttribute(`${basePath}en/`)}">Open Pattern Sprint</a>.</p></body></html>
`, "utf8");

console.log(`Built ${supportedLocales.length} locales to ${dist}`);

function renderPage(locale, assetBase) {
  const strings = locales[locale];
  const canonical = `${siteRoot}${locale}/`;
  const alternates = [
    ...supportedLocales.map((code) =>
      `<link rel="alternate" hreflang="${code}" href="${escapeAttribute(`${siteRoot}${code}/`)}">`
    ),
    `<link rel="alternate" hreflang="x-default" href="${escapeAttribute(`${siteRoot}en/`)}">`
  ].join("\n    ");
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Pattern Sprint",
    applicationCategory: "GameApplication",
    operatingSystem: "Any",
    inLanguage: locale,
    description: strings.description,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }
  };
  const replacements = {
    "@@LANG@@": locale,
    "@@DIR@@": strings.rtl ? "rtl" : "ltr",
    "@@TITLE@@": escapeHtml(strings.title),
    "@@DESCRIPTION@@": escapeAttribute(strings.description),
    "@@CANONICAL@@": escapeAttribute(canonical),
    "@@ALTERNATES@@": alternates,
    "@@OG_IMAGE@@": escapeAttribute(`${siteRoot}assets/og-card.png`),
    "@@ASSET_BASE@@": assetBase,
    "@@BASE_PATH@@": basePath,
    "@@JSON_LD@@": JSON.stringify(schema).replace(/</g, "\\u003c"),
    "@@DAILY@@": escapeHtml(strings.daily),
    "@@HEADLINE@@": escapeHtml(strings.headline),
    "@@TAGLINE@@": escapeHtml(strings.tagline),
    "@@DATE@@": "",
    "@@START@@": escapeHtml(strings.start),
    "@@PRACTICE@@": escapeHtml(strings.practice),
    "@@HOW_TITLE@@": escapeHtml(strings.howTitle),
    "@@HOW_TEXT@@": escapeHtml(strings.howText),
    "@@SEO_HEADING@@": escapeHtml(strings.seoHeading),
    "@@SEO_COPY@@": escapeHtml(strings.seoCopy),
    "@@FOOTER@@": escapeHtml(strings.footer)
  };
  let page = template;
  for (const [token, value] of Object.entries(replacements)) page = page.replaceAll(token, value);
  return page;
}

function normalizeBase(value) {
  const trimmed = value.trim();
  const withLeading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
