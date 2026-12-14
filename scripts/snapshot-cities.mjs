#!/usr/bin/env node
/**
 * Snapshot Natural Earth 1:50m Populated Places (Public Domain) into content/data/cities.json
 * for the globe's population-weighted night-side city lights.
 * Run manually (`npm run snapshot:cities`); the app build never touches the network.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_populated_places_simple.geojson';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'data', 'cities.json');

async function fetchGeoJson() {
  try {
    const res = await fetch(URL, { signal: AbortSignal.timeout(25_000) });
    if (res.ok) return await res.json();
  } catch { /* fallback to curl for proxy environments */ }
  const raw = execFileSync('curl', ['-fsSL', '--max-time', '25', URL], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  return JSON.parse(raw);
}

async function main() {
  const geo = await fetchGeoJson();
  const features = Array.isArray(geo?.features) ? geo.features : [];
  const cities = [];
  for (const f of features) {
    const coords = f?.geometry?.coordinates;
    const pop = Number(f?.properties?.pop_max ?? f?.properties?.POP_MAX ?? 0);
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lon = Number(coords[0]), lat = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !(pop > 0)) continue;
    cities.push([+lat.toFixed(3), +lon.toFixed(3), Math.round(pop)]);
  }
  cities.sort((a, b) => b[2] - a[2]);
  const snapshot = new Date().toISOString().slice(0, 10);
  const doc = {
    source: 'Natural Earth 1:50m Populated Places (ne_50m_populated_places_simple.geojson)',
    licence: 'Public Domain',
    snapshot,
    count: cities.length,
    cities,
  };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(doc) + '\n');
  console.log(`cities snapshot ${snapshot}: ${cities.length} places -> ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
