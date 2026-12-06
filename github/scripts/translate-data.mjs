import fs from "node:fs";
import path from "node:path";

const API_URL = process.env.TRANSLATE_API_URL;
if (!API_URL) {
  console.error("Missing TRANSLATE_API_URL secret.");
  process.exit(1);
}

const cache = new Map();

async function translateText(text, target) {
  if (!text || !text.trim()) return "";
  const key = `${target}::${text}`;
  if (cache.has(key)) return cache.get(key);

  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, target })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Translate API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  if (!data.translation) {
    throw new Error("No translation field returned.");
  }

  cache.set(key, data.translation);
  return data.translation;
}

// Recursively fill any `*_zh` or `*_ms` string field that is empty/missing using `*_en`
// Also handles arrays of strings (`rules_zh`, `rules_ms` paired with `rules_en`)
async function fillTranslations(node) {
  if (!node || typeof node !== "object") return;

  if (Array.isArray(node)) {
    for (const item of node) {
      await fillTranslations(item);
    }
    return;
  }

  // Pair array fields like rules_en -> rules_zh / rules_ms
  for (const key of Object.keys(node)) {
    if (key.endsWith("_en") && Array.isArray(node[key])) {
      const base = key.slice(0, -3);
      for (const lang of ["zh", "ms"]) {
        const targetKey = `${base}_${lang}`;
        const existingArr = Array.isArray(node[targetKey]) ? node[targetKey] : [];
        if (existingArr.length === 0 && node[key].length > 0) {
          const translatedArr = [];
          for (const line of node[key]) {
            if (typeof line === "string" && line.trim()) {
              translatedArr.push(await translateText(line, lang));
            } else {
              translatedArr.push(line || "");
            }
          }
          node[targetKey] = translatedArr;
        }
      }
    }
  }

  // Pair string fields like title_en / body_en / reason_en / overview_en / text_en / banner_en
  for (const key of Object.keys(node)) {
    if (key.endsWith("_en") && typeof node[key] === "string" && node[key].trim()) {
      const base = key.slice(0, -3);
      for (const lang of ["zh", "ms"]) {
        const targetKey = `${base}_${lang}`;
        const currentVal = typeof node[targetKey] === "string" ? node[targetKey].trim() : "";
        if (!currentVal) {
          node[targetKey] = await translateText(node[key], lang);
        }
      }
    }
  }

  // Recurse into child objects/arrays
  for (const key of Object.keys(node)) {
    if (node[key] && typeof node[key] === "object") {
      await fillTranslations(node[key]);
    }
  }
}

const dataDir = path.resolve("data");
const files = fs.readdirSync(dataDir).filter((f) => f.endsWith(".json"));

for (const file of files) {
  const fullPath = path.join(dataDir, file);
  const raw = fs.readFileSync(fullPath, "utf8");
  const json = JSON.parse(raw);
  const before = JSON.stringify(json);
  await fillTranslations(json);
  const after = JSON.stringify(json);
  if (before !== after) {
    fs.writeFileSync(fullPath, JSON.stringify(json, null, 2) + "\n", "utf8");
    console.log(`Updated translations in data/${file}`);
  }
}
