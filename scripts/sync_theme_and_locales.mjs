#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const STRICT = process.argv.includes("--strict");

const FRONTEND_SRC = path.join(ROOT, "frontend/src");
const LOCALES_DIR = path.join(ROOT, "internal/locale/default_locales");
const THEME_PAIRS = [
  [
    path.join(ROOT, "frontend/src/lib/shared/theme/theme_default.json"),
    path.join(ROOT, "internal/theme/default_theme.json"),
  ],
  [
    path.join(ROOT, "frontend/src/lib/shared/theme/theme_light.json"),
    path.join(ROOT, "internal/theme/light_theme.json"),
  ],
];

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function flattenKeys(obj, prefix = "", out = new Set()) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    if (k === "_meta") continue;
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      flattenKeys(v, next, out);
    } else {
      out.add(next);
    }
  }
  return out;
}

function syncThemeFiles() {
  for (const [fePath, goPath] of THEME_PAIRS) {
    if (!fs.existsSync(fePath) || !fs.existsSync(goPath)) continue;
    const feContent = fs.readFileSync(fePath, "utf8");
    const goContent = fs.readFileSync(goPath, "utf8");
    if (feContent !== goContent) {
      fs.writeFileSync(goPath, feContent, "utf8");
      console.log(`[sync] Sincronizado ${path.relative(ROOT, goPath)} <- ${path.relative(ROOT, fePath)}`);
    }
  }
}

function main() {
  syncThemeFiles();

  const files = walkFiles(FRONTEND_SRC, [".svelte", ".ts"]);
  const usedKeys = new Map();
  const rawTagViolations = [];

  const keyRegex = /\b(?:t|labelKey|themeKey)\s*(?:=|\()\s*["']([a-zA-Z0-9_.-]+)["']/g;
  const rawTagRegex = /<(button|input|label)\b/g;

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const content = fs.readFileSync(file, "utf8");

    let match;
    while ((match = keyRegex.exec(content)) !== null) {
      const key = match[1];
      if (!usedKeys.has(key)) usedKeys.set(key, rel);
    }

    const isSharedComponent = rel.startsWith("frontend/src/lib/shared/components/");
    if (!isSharedComponent && rel.endsWith(".svelte") && !content.includes("ui-raw-allowed")) {
      while ((match = rawTagRegex.exec(content)) !== null) {
        rawTagViolations.push(`${rel}: <${match[1]}>`);
      }
    }
  }

  // Validar chaves de tradução em pt-BR.json e en-US.json
  const missingLocaleKeys = [];
  for (const localeFile of ["pt-BR.json", "en-US.json"]) {
    const full = path.join(LOCALES_DIR, localeFile);
    if (!fs.existsSync(full)) continue;
    const data = JSON.parse(fs.readFileSync(full, "utf8"));
    const available = flattenKeys(data);
    for (const [key, where] of usedKeys.entries()) {
      if (!available.has(key)) {
        missingLocaleKeys.push(`${localeFile}: chave "${key}" usada em ${where}`);
      }
    }
  }

  console.log(`[sync:i18n-theme] ${files.length} arquivos verificados, ${usedKeys.size} chaves estáticas encontradas.`);
  if (missingLocaleKeys.length > 0) {
    console.warn(`[warn] ${missingLocaleKeys.length} chaves de tradução ausentes (primeiras 10):`);
    for (const msg of missingLocaleKeys.slice(0, 10)) console.warn("  -", msg);
  }
  if (rawTagViolations.length > 0) {
    console.warn(`[warn] ${rawTagViolations.length} tags HTML cruas fora de shared/components (primeiras 10):`);
    for (const msg of rawTagViolations.slice(0, 10)) console.warn("  -", msg);
  }

  if (STRICT && (missingLocaleKeys.length > 0 || rawTagViolations.length > 0)) {
    process.exit(1);
  }
}

main();
