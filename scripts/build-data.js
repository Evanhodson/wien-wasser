// Downloads Vienna's official drinking-fountain dataset (Stadt Wien Open Data, CC BY 4.0)
// and writes a compact fountains.json for the site. Run by the GitHub Action daily.
const fs = require("fs");

const SRC =
  "https://data.wien.gv.at/daten/geo?service=WFS&request=GetFeature&version=1.1.0" +
  "&typeName=ogdwien:TRINKBRUNNENOGD&srsName=EPSG:4326&outputFormat=json";

(async () => {
  const r = await fetch(SRC, { headers: { "User-Agent": "wien-wasser (github.com/Evanhodson/wien-wasser)" } });
  if (!r.ok) throw new Error("Upstream " + r.status);
  const gj = await r.json();

  // Field overview (keys + a few distinct values) to help decide filters.
  const schema = {};
  for (const f of gj.features || []) for (const [k, v] of Object.entries(f.properties || {})) {
    const e = schema[k] || (schema[k] = { n: 0, vals: {} });
    e.n++; const sv = String(v).slice(0, 60);
    if (Object.keys(e.vals).length < 40 || e.vals[sv]) e.vals[sv] = (e.vals[sv] || 0) + 1;
  }
  const types = {};
  const fountains = [];
  for (const f of gj.features || []) {
    const p = f.properties || {};
    const type = (p.BASIS_TYP_TXT || "").trim();
    types[type] = (types[type] || 0) + 1;
    // Drinking water only. Skips decorative/play fountains, mist showers, splash pads,
    // groundwater pumps (not potable) and dog-only bowls.
    if (!/Trinkbrunnen|Trinkhydrant|Auslaufbrunnen|ESC-Brunnen/.test(type)) continue;
    const c = f.geometry && f.geometry.coordinates;
    if (!c || c.length < 2) continue;
    fountains.push({ id: p.OBJECTID, lat: +c[1].toFixed(6), lon: +c[0].toFixed(6), type });
  }
  if (fountains.length < 100) throw new Error("Suspiciously few fountains: " + fountains.length);

  fs.mkdirSync("_site", { recursive: true });
  fs.writeFileSync("_site/fountains.json",
    JSON.stringify({ updated: new Date().toISOString(), count: fountains.length, schema, types, fountains }));
  fs.writeFileSync("_site/schema.json", JSON.stringify(schema, null, 1));
  console.log("Types:", types);
  console.log("Kept", fountains.length, "of", (gj.features || []).length);
})().catch(e => { console.error(e); process.exit(1); });
