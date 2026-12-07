// `npm run caterpillars -- --region pnw` — what a region's caterpillars look
// like, when they are out, and who else records them on the plant.
//
// The wildlife layer says *which* butterfly a plant raises. A gardener standing
// at the plant meets the caterpillar, and every photograph the app had was of
// the adult. This asks three open sources the three things the page then shows:
//
//   1. **When** — iNaturalist, research-grade sightings inside the region's box
//      that an identifier annotated "Life Stage: Larva", counted by month. A
//      count, not a judgment: the page shows it and names the source.
//   2. **What it looks like** — the same sightings' photographs, reusable
//      licences only, most-faved first. A shortlist; a person picks one
//      (`data/sources/caterpillars/picks.json`) and `--apply` writes it out.
//      Nothing is chosen by the script.
//   3. **Is it really on this plant** — GloBI, asked for the insect on the
//      plant's species and then its genus, with the studies that say so. A
//      second opinion on the tie's own `basis`, recorded beside it.
//
// A group ("Grass skippers") is no taxon, so it is asked as its members, and
// only the members iNaturalist has seen in the region count. The page says
// which species the picture shows.
//
// **"Larva" is somebody's annotation, and some are wrong.** The first shortlist
// had adults on flowers and one robin in it: a sighting with several
// photographs, or a slip of the thumb. That is why no photograph ships unpicked,
// and why a season needs `MIN_SEASON_RECORDS` sightings before it is printed —
// at a dozen, the mistakes are the signal.
//
// Writes `data/sources/caterpillars/<region>.json` (the evidence, a row per
// line) and `app/src/data/caterpillar-seasons.json` (what ships). `--apply`
// only rebuilds `app/src/data/caterpillar-photos.json` from the picks;
// `--offline` only rebuilds the seasons from the evidence already on disk.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireProxyAwareFetch } from "./_net.mjs";
import { openLoader } from "./_load-ts.mjs";
import { snapshotJson } from "./_snapshot-json.mjs";
import { withSeeds } from "./_regions.mjs";
import { askedNames } from "./_fauna.mjs";
import { studyOfCitation } from "./_globi.mjs";

requireProxyAwareFetch("caterpillars");

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(APP, "..", "data", "sources", "caterpillars");
const SEASONS = join(APP, "src", "data", "caterpillar-seasons.json");
const PHOTOS = join(APP, "src", "data", "caterpillar-photos.json");
const PICKS = join(OUT_DIR, "picks.json");
const UA = "IndigeneCaterpillars/0.1 (https://github.com/olivierlacan/indigene)";
const INAT = "https://api.inaturalist.org/v1";
const GLOBI = "https://api.globalbioticinteractions.org";
/** iNaturalist's "Life Stage" annotation, and its "Larva" value. */
const LARVA = { term_id: 1, term_value_id: 6 };
/** The licences that let a photograph be shown with credit — the hero
 *  harvester's list. All-rights-reserved photographs are never offered. */
const LICENCES = ["cc0", "cc-by", "cc-by-sa", "cc-by-nc", "cc-by-nc-sa"];
const SHORTLIST = 8;

const args = process.argv.slice(2);
const regionId = args.includes("--region") ? args[args.indexOf("--region") + 1] : null;
const applyOnly = args.includes("--apply");
const offline = args.includes("--offline");
if (!regionId) {
  console.error("usage: npm run caterpillars -- --region <id> [--apply | --offline]");
  process.exit(2);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, politeMs = 1100) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(45000) });
      await sleep(politeMs);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (e) {
      if (attempt >= 2) throw e;
      await sleep(4000 * (attempt + 1));
    }
  }
}
const qs = (o) => new URLSearchParams(Object.entries(o).map(([k, v]) => [k, String(v)])).toString();

const loader = await openLoader();
const { WILDLIFE, SUPPORT } = await loader.load("/src/data/wildlife.ts");
const { REGIONS: RAW } = await loader.load("/src/data/regions.ts");
const { MIN_SEASON_RECORDS, seasonRow } = await loader.load("/src/lib/caterpillar-season.ts");
const REGIONS = await withSeeds(RAW);
await loader.close();

const region = REGIONS.find((r) => r.meta.id === regionId);
if (!region) {
  console.error(`no region "${regionId}"`);
  process.exit(2);
}
const { minLat, maxLat, minLon, maxLon } = region.meta.bounds;
const BOX = { swlat: minLat, swlng: minLon, nelat: maxLat, nelng: maxLon };
const animalById = new Map(WILDLIFE.map((w) => [w.id, w]));
const plantById = new Map(region.seed.map((p) => [p.id, p]));

/** Every caterpillar-host tie the region ships: animal → its plants. */
const hostTies = new Map();
for (const [plantId, links] of Object.entries(SUPPORT[regionId] ?? {})) {
  for (const link of links) {
    if (link.support !== "host" || !plantById.has(plantId)) continue;
    if (!hostTies.has(link.wildlifeId)) hostTies.set(link.wildlifeId, []);
    hostTies.get(link.wildlifeId).push(plantId);
  }
}

// ------------------------------------------------------------ iNaturalist

async function taxonId(name) {
  const r = await get(`${INAT}/taxa?${qs({ q: name, rank: "species", per_page: 5 })}`);
  return r.results.find((t) => t.name === name)?.id ?? null;
}

const larvaQuery = (taxon, extra = {}) => ({ taxon_id: taxon, ...LARVA, quality_grade: "research", ...extra });

async function monthCounts(taxon) {
  const r = await get(`${INAT}/observations/histogram?${qs({ ...larvaQuery(taxon, BOX), date_field: "observed", interval: "month_of_year" })}`);
  const by = r.results?.month_of_year ?? {};
  return Array.from({ length: 12 }, (_, i) => by[i + 1] ?? 0);
}

function photoRow(obs, p, inRegion) {
  return {
    observationId: obs.id,
    photoId: p.id,
    license: p.license_code,
    observer: obs.user?.login ?? null,
    attribution: p.attribution ?? null,
    observedOn: obs.observed_on ?? null,
    place: obs.place_guess ?? null,
    taxonName: obs.taxon?.name ?? null,
    faves: obs.faves_count ?? 0,
    inRegion,
    url: p.url,
  };
}

async function shortlist(taxon) {
  const out = [];
  for (const [inRegion, where] of [[true, BOX], [false, {}]]) {
    if (out.length >= 3) break;
    const r = await get(`${INAT}/observations?${qs({ ...larvaQuery(taxon, where), photo_license: LICENCES.join(","), order_by: "votes", per_page: 20 })}`);
    for (const obs of r.results) {
      const p = (obs.photos ?? []).find((x) => x.url && LICENCES.includes(x.license_code));
      if (!p || out.some((c) => c.observationId === obs.id)) continue;
      out.push(photoRow(obs, p, inRegion));
      if (out.length >= SHORTLIST) break;
    }
  }
  return out;
}

// ------------------------------------------------------------------ GloBI

/** GloBI's records of the insect on a plant name, and the studies behind them. */
async function globi(animal, plant) {
  const payload = await get(
    `${GLOBI}/interaction?${qs({ sourceTaxon: animal, targetTaxon: plant, type: "json", limit: 200, includeObservations: true })}` +
      "&field=study_citation&field=study_source_citation",
    200,
  );
  const cols = payload?.columns ?? [];
  const studies = new Set();
  for (const row of payload?.data ?? []) {
    for (const name of ["study_source_citation", "study_citation"]) {
      const label = studyOfCitation(row[cols.indexOf(name)] ?? "");
      if (label) studies.add(label);
    }
  }
  return { records: (payload?.data ?? []).length, studies: [...studies].sort() };
}

// ------------------------------------------------------------------ picks

const sized = (url, size) => url.replace(/\/(square|small|medium|large|original)\.(\w+)$/i, `/${size}.$2`);

/** Rebuild the shipped photographs for this region from the picks file. */
async function applyPicks() {
  const picks = existsSync(PICKS) ? JSON.parse(readFileSync(PICKS, "utf8")) : {};
  const table = existsSync(PHOTOS) ? JSON.parse(readFileSync(PHOTOS, "utf8")) : {};
  for (const byRegion of Object.values(table)) delete byRegion[regionId];
  for (const [animal, observationId] of Object.entries(picks[regionId] ?? {})) {
    if (!hostTies.has(animal)) throw new Error(`pick for "${animal}", which has no host tie in ${regionId}`);
    const obs = (await get(`${INAT}/observations/${observationId}`)).results[0];
    if (!obs) throw new Error(`observation ${observationId} not found`);
    const larva = (obs.annotations ?? []).some((a) => a.controlled_attribute_id === LARVA.term_id && a.controlled_value_id === LARVA.term_value_id);
    const p = (obs.photos ?? []).find((x) => x.url && LICENCES.includes(x.license_code));
    if (obs.quality_grade !== "research" || !larva || !p) {
      throw new Error(`${animal}: observation ${observationId} is not a research-grade, larva-annotated sighting with a reusable photograph`);
    }
    const row = photoRow(obs, p, true);
    (table[animal] ??= {})[regionId] = {
      photoId: row.photoId,
      observationId: row.observationId,
      observer: row.observer,
      license: row.license,
      attribution: row.attribution,
      observedOn: row.observedOn,
      place: row.place,
      taxonName: row.taxonName,
      thumbUrl: sized(row.url, "square"),
      mediumUrl: sized(row.url, "medium"),
      largeUrl: sized(row.url, "large"),
    };
  }
  const sorted = Object.fromEntries(Object.entries(table).filter(([, v]) => Object.keys(v).length).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(PHOTOS, `${JSON.stringify(sorted, null, 2)}\n`);
  console.log(`${Object.keys(picks[regionId] ?? {}).length} picked photographs written for ${regionId}`);
}

/** What ships: the months, for the animals with enough sightings to say. */
function writeSeasons(byAnimal, checked) {
  const shipped = existsSync(SEASONS) ? JSON.parse(readFileSync(SEASONS, "utf8")) : { regions: {} };
  shipped.regions[regionId] = { checked, animals: Object.fromEntries(Object.entries(byAnimal).sort(([a], [b]) => a.localeCompare(b))) };
  // One animal per line, so a recount is a one-line diff.
  const body = Object.entries(shipped.regions).map(([id, r]) =>
    `    ${JSON.stringify(id)}: {\n      "checked": ${JSON.stringify(r.checked)},\n      "animals": {\n` +
    Object.entries(r.animals).map(([a, row]) => `        ${JSON.stringify(a)}: ${JSON.stringify(row)}`).join(",\n") +
    "\n      }\n    }").join(",\n");
  writeFileSync(SEASONS, `{\n  "regions": {\n${body}\n  }\n}\n`);
}

if (offline) {
  const doc = JSON.parse(readFileSync(join(OUT_DIR, `${regionId}.json`), "utf8"));
  const byAnimal = {};
  for (const row of doc.animals) {
    const season = seasonRow(row.months, row.species.map((sp) => sp.name), Boolean(animalById.get(row.animal).members?.length));
    if (season) byAnimal[row.animal] = season;
  }
  writeSeasons(byAnimal, doc.checked);
  console.log(`${Object.keys(byAnimal).length} seasons rebuilt from the evidence of ${doc.checked}`);
  process.exit(0);
}

if (applyOnly) {
  await applyPicks();
  process.exit(0);
}

// -------------------------------------------------------------------- run

const TAXA = JSON.parse(readFileSync(join(APP, "src", "data", "wildlife-taxa.json"), "utf8"));
const rows = [];
const seasons = {};

for (const [animalId, plants] of hostTies) {
  const w = animalById.get(animalId);
  // A group is asked as its members; a single species as its own taxon.
  const asked = [];
  if (w.members?.length) {
    for (const name of w.members) {
      const id = await taxonId(name);
      if (id) asked.push({ name, id });
    }
  } else if (TAXA[animalId]) {
    asked.push({ name: w.latin, id: TAXA[animalId] });
  }

  const species = [];
  for (const { name, id } of asked) {
    const months = await monthCounts(id);
    const total = months.reduce((a, b) => a + b, 0);
    // A member nobody has photographed as a caterpillar here adds nothing to
    // the page, and asking for its photographs would borrow another region's.
    if (w.members?.length && total === 0) continue;
    species.push({ name, taxonId: id, months, total, candidates: await shortlist(id) });
  }
  species.sort((a, b) => b.total - a.total);

  const ties = [];
  for (const plantId of plants) {
    const latin = plantById.get(plantId).latin;
    const genus = latin.split(" ")[0];
    let atSpecies = { records: 0, studies: [] };
    let atGenus = { records: 0, studies: [] };
    for (const name of askedNames(w)) {
      const s = await globi(name, latin);
      atSpecies = { records: atSpecies.records + s.records, studies: [...new Set([...atSpecies.studies, ...s.studies])].sort() };
      const g = await globi(name, genus);
      atGenus = { records: atGenus.records + g.records, studies: [...new Set([...atGenus.studies, ...g.studies])].sort() };
    }
    ties.push({ plant: plantId, latin, globiSpecies: atSpecies, globiGenus: atGenus });
  }

  const months = Array.from({ length: 12 }, (_, i) => species.reduce((a, s) => a + s.months[i], 0));
  const total = months.reduce((a, b) => a + b, 0);
  rows.push({ animal: animalId, total, months, species, ties });
  const season = seasonRow(months, species.map((s) => s.name), Boolean(w.members?.length));
  if (season) seasons[animalId] = season;
  const unbacked = ties.filter((t) => !t.globiGenus.records).length;
  console.log(
    `  ${animalId.padEnd(28)} ${String(total).padStart(5)} larva records` +
      `${total < MIN_SEASON_RECORDS ? " (too few for a season)" : ""}` +
      ` · ${species.reduce((a, s) => a + s.candidates.length, 0)} photos` +
      ` · GloBI backs ${ties.length - unbacked}/${ties.length} ties`,
  );
}

const checked = new Date().toISOString().slice(0, 10);
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(
  join(OUT_DIR, `${regionId}.json`),
  snapshotJson({ region: regionId, checked, box: BOX, source: "iNaturalist research-grade observations annotated Life Stage: Larva; GloBI interaction records", animals: rows }, "animals"),
);
writeSeasons(seasons, checked);
console.log(`\n${rows.length} animals · ${Object.keys(seasons).length} with a season to show · ${regionId}`);
