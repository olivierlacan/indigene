# Data sources & licensing

The brief asked, explicitly, to check the licence on every upstream source
before depending on it and to say plainly what was found. Here is that audit as
of the Phase 1 build. **None of these are scraped**; each is a documented public
API or an openly licensed dataset. Where reuse terms are uncertain, that is
called out and the dependency is kept optional.

This document is the licensing audit, written for a developer. Its plain-language
companion — which of our numbers are counted, which are our own judgment, what
we're assuming, and where we think we're most likely wrong — is the in-app page
at [`#/sources`](https://indigene.app/#/sources)
(`app/src/steps/sources.ts`). Anything claimed here should be consistent with
what that page tells the public.

## How a source gets in

The tables in this document say what each source is *allowed* to give us. This
section says why we believed it in the first place: the questions asked before a
dataset is wired into anything, the job it's admitted for, and the reasons some
were turned away.

The short version, because it's the part people assume we skip: **no source is
trusted wholesale, and no source writes a row.** A source is admitted for one
specific claim, at one specific strength, and a person still makes the call.

### The four questions

**1. Does it record the claim we intend to make?**

Asked *before* anything is designed around the source — the "verify before
trusting" rule in
[`docs/france-localization-plan.md`](docs/france-localization-plan.md) §4.3 —
because a dataset that measures something adjacent is the cheapest way to ship
a confident falsehood. `hostLepCount` claims *"this many butterflies and moths raise their
caterpillars on this plant"* — much stronger than *"an adult was seen on this
flower"* — so both candidate sources were held to it:

- The **Gaytán matrix** passed. Its own README says it documents larval
  host-plant associations, which is exactly the claim. It supplies the European
  counts.
- **GloBI** failed. Life stage is present on **17 of 200** sampled observation
  records, so a count built on it would blend a caterpillar stripping a leaf
  with an adult resting on one
  ([`docs/us-host-counts-plan.md`](docs/us-host-counts-plan.md) §2). No shipped
  number comes from it.

GloBI then passed a *different*, smaller question — *does a record name the
study behind it?* **100 of 100** — so it proposes named ties and never counts
anything. One publisher, two verdicts, because admission is per claim, not per
publisher.

**2. Can a reader check it, independently of us?**

We prefer a source someone can download and recompute from scratch, and we rank
sources by that. It's why the CC-BY Gaytán matrix replaced the interim European
estimates outright, and why the terms-uncertain NWF/Tallamy figures are flagged
in their own row rather than quietly relied on. Where the best available source
isn't open, the number says so — the in-app page names the American host counts
as the weaker half for exactly this reason, rather than presenting both
continents as equally checkable.

**3. Is it the authority for *that place*?**

A global average is not an answer to "is this native here". Native status comes
from the national reference for the country in question — USDA PLANTS in the
US, TAXREF/INPN and Tela Botanica in France — and the boundary that selects a
region comes from that continent's own agency (EPA Omernik, EEA biogeographical
regions). This is also why a perfectly good source can be refused on fit alone:
VASCAN is an excellent Canadian list and the wrong authority for an fr-FR
edition (see *Vernacular names* below).

**4. What happens when it's wrong, absent, or silent?**

Every live source degrades to `null` rather than to a guess, so no provider's
outage or terms can hold the app hostage. And a check that can only report
agreement isn't a check: `check-vernacular.mjs` fails on a **disagreement** and
equally on **an authority that answers nothing at all**, because a national
reference gone quiet behind a changed header would otherwise read as "no French
name exists for any of these 258 taxa".

### The five jobs, and what each one may decide

A source is admitted to one of these. The job is the permission — a finder never
becomes a citation, and a display source never touches a verdict.

| Job | May decide | Examples |
|---|---|---|
| **Backbone** | Identity only: that two sources mean the same taxon | IPNI (the anchor), GBIF `usageKey`, ITIS, USDA `Symbol`, TAXREF |
| **Authority** | The fact itself, cited per row in `basis` | USDA PLANTS (native status), Gaytán matrix (host counts), EPA/EEA (ecoregion), SoilGrids, Open-Meteo |
| **Finder** | Nothing. Proposes candidates for a human to accept or reject | GloBI (`wildlife-candidates.mjs`), GBIF occurrence density (`candidates.mjs`) — neither is ever the citation; the study *behind* the record is |
| **Corroborator** | Nothing on its own; it can contradict what we already assert | iNaturalist `similar_species` for look-alikes, Tela Botanica as a second opinion on TAXREF, DBIF v2 (identified, not yet run) |
| **Display-only** | Nothing at all | iNaturalist photos and sightings, Nominatim place names, Natural Earth outlines |

### Yes, there is an editorial call — here's where it sits

A finder proposes; a person disposes. `wildlife-candidates.mjs` returns the
animals GloBI records on a plant we ship; someone reads the study behind each
record, discards what doesn't hold, and writes the tie — its support kind, its
`reliance`, and its `basis` naming *the study*, not "GloBI says so". Same for
plants: `candidates.mjs` produces a shortlist with evidence and explicitly does
not write rows, because a row carries size curves, eco-scores and care notes
that no dataset published.

Two things make that judgment auditable rather than a matter of trusting us:

- **Every fact carries its own `basis`**, and the dev-time audits refuse a claim
  without one — `auditSupport` for wildlife ties, `auditLookalikes` for
  look-alikes (which also refuses a tell that describes only one of the two
  plants).
- **Every plant's `confidence` is worked out, not typed** (`lib/confidence.ts`).
  A row records where its caterpillar count came from (`hostCountFrom`:
  counted, published, estimated, rough, none); a count from a dataset for the
  region is high, a published or estimated one medium, a rough or unsourced
  one low, and a row citing nobody for native status is low whatever its count.
  A row may sit lower with a "Confidence medium: …" reason in its `basis`,
  never higher. `confidence.test.ts` holds every shipped row to the rule.
  Regions are not equally well served, and the rating says so per plant.

The one place we invented a scale outright is the six 0–100 eco-scores, and the
in-app page says so and puts them first on the list of things to doubt.

### Grounds for refusal

"We didn't use it" covers several different things, and collapsing them loses
the reason. A source is refused on terms, on claim, on place, or on there being
no source at all:

| Refused | Reason | Kind |
|---|---|---|
| **BONAP county maps** | Reuse terms forbid it | Terms |
| **GloBI, for host counts** | Doesn't record life stage often enough to support the claim | Wrong claim |
| **VASCAN** | Canadian French in an fr-FR edition — "douglas de Menzies" beside "sapin de Douglas" | Wrong place |
| **Machine translation** for missing names | Produces plausible names no reference list backs | No source at all |
| **Apis mellifera** in the wildlife catalog | Introduced; the point is native plants feeding native wildlife | Out of scope by design |

A refusal is recorded here rather than forgotten, so nobody rediscovers a bad
source as a good idea six months later.

### After it ships, it keeps getting asked

Admission isn't permanent. `check-vernacular.mjs` re-asks all three name
authorities quarterly in CI and commits the answer;
`check-lookalikes.mjs` asks iNaturalist whether people are recorded actually
making each mix-up we describe; `probe-eea.mjs` and `probe-globi.mjs` commit
what an upstream service answered and when, so drift shows up in a diff. The
GloBI probe is also the standing reminder that a *query* can be wrong in a way
that looks like a fact about the data: its first run concluded GloBI carried no
citations, which was true of the default response shape and false of the data,
and it cost this repo a shipped feature until it was re-measured.

### What is re-asked, by what, and how often

The table in [`docs/source-ledger.md`](docs/source-ledger.md) says which sources
stand behind each region. This one says what happens to each *kind of claim*
after it ships: who is asked again, how, and whether a wrong answer can stop a
merge. "Gate" means a pull request fails; "report" means a person reads it.

| Claim | Re-asked of | How | When | On a wrong answer |
|---|---|---|---|---|
| **This plant is native here** | Kew WCVP (every region) | `npm run native:check` → `data/sources/wcvp/`; `native-check.test.ts` refuses a row with no verdict on record | the test on every PR; the check by hand after any roster change, and `--all` quarterly (`native.yml`) | gate — a row nobody has checked, a snapshot out of step with the roster, or a verdict that is new or has changed since the one on record |
| — and in Canada | VASCAN (Pacific Northwest, St Lawrence) | `npm run vascan:check`, offline against the fetched archive | quarterly (`native.yml`), and by hand | gate — an introduced row fails the job |
| **Caterpillar host count**, `counted` | Gaytán 2026 · Plant-SyNZ · HOSTS | `host-counts.test.ts` compares every counted row to its committed table | every PR | gate |
| — `published` / `estimated` (the US regions) | nobody — Tallamy / NWF cannot be re-read under its terms | `confidence.ts` rates the row medium at best and the page says so | — | not re-askable; the rating is the honest answer |
| **This animal is native here** | NatureServe (US states, Canadian provinces) · UK Species Inventory via the NBN Atlas, with GBIF records (Ireland, Scotland) · TAXREF (France) · iNaturalist's checklist (New Zealand) · GRIIS (every region) | `npm run wildlife:native` → `data/sources/wildlife-native/`; `wildlife-native.test.ts` refuses a tied animal with no verdict on record, and a group with no `members` | the test on every PR; the check quarterly (`native.yml`) | gate — an animal nobody has checked, a snapshot out of step, or a verdict that is new or has changed |
| **Which animal a plant feeds** | the studies GloBI relays (for ties whose `basis` opens "GloBI —") · DBIF, the Database of Insects and their Food Plants (caterpillar-host ties in Ireland and Scotland) | `npm run wildlife:ties` → `data/sources/wildlife-ties/`; `wildlife-native.test.ts` refuses a GloBI tie with no check on record; `auditSupport` refuses a tie with no source | the test and audit on every PR; the check quarterly | gate on a missing source or an unchecked GloBI tie; a tie no source re-confirms is a report. Ties citing Xerces, NWF, Cornell or the Wildflower Center still cannot be re-read by a script |
| **What its caterpillar looks like, and when** (Pacific Northwest so far) | iNaturalist — research-grade sightings annotated *Life Stage: Larva*, by month, in the region's box · Miller & Hammond 2003 (USDA Forest Service), BAMONA and Pacific Northwest Moths for the description · GloBI as a second opinion on each host tie | `npm run caterpillars -- --region <id>` → `data/sources/caterpillars/`; `caterpillars.test.ts` refuses a season under 30 sightings, a photograph nobody picked or credited, and a host animal with neither a description nor a reason on record | the test on every PR; the count by hand | gate on the test; GloBI's silence on a tie is a report |
| **Look-alikes and their tells** | the extension bulletin or flora in `basis`; iNaturalist for corroboration | `auditLookalikes` (every PR); `npm run lookalikes:check` asks iNaturalist whether people make the mix-up | every PR / by hand | gate on a missing source or one-sided tell; corroboration is a report, by design |
| **How invasive, and who says so** (`listing`) | Cal-IPC, Virginia DCR, FISC, the French conservatories, the weed boards | `npm run listings:check` re-reads each body's list | twice a year (`listings.yml`) | gate — disagreement *and* silence fail the job |
| **Native swaps and most-wanted invasives** | the source in `basis` | `auditAlternatives`, `auditInvasives` | every PR | gate on a missing source or count; not re-asked |
| **French names** | TAXREF (its own download, extracted by hand; GBIF's copy as fallback) · Tela Botanica · Wikidata | `npm run names:check` → `data/sources/vernacular-names/` | quarterly (`vernacular.yml`) | gate on a disagreement or on TAXREF answering nothing. TAXREF's own API sits behind a Cloudflare challenge that refuses every script, so the check reads the official download (or GBIF's copy without one); Tela's vernacular hop answers once asked only for columns it has, and resets the odd connection under load, which the retry covers |
| **Identity** — one taxon, one id | IPNI · WFO · GBIF · iNaturalist · TAXREF | `npm run reconcile`; `registry:check` audits the result | monthly gap-fill, quarterly in full (`reconcile.yml`); the audit on every data PR (`registry.yml`) | gate |
| **Which region a spot is in** | EPA · EEA · CEC · RESOLVE | `plants.test.ts` pins the rule offline; `npm run selection:check` stands in real places online | every PR / by hand | gate / report |
| **Conservation rank** | NatureServe · IUCN, via iNaturalist | `npm run conservation` rewrites `conservation.json` | by hand only (last 2026-09-24) | not re-asked on a schedule |
| **Record counts, photos, reading links** | GBIF · iNaturalist · each page | `region-counts.yml`, `inat-heroes.yml`, `hero-photos.yml`, `reading.yml` | monthly · weekly · quarterly · monthly | report, opened as a PR |

Three things the table makes plain. The strongest claims — native status and
the counted host figures — are now gated offline on every pull request, so
"insufficient evidence" is a red check rather than a sentence in this file. The
US caterpillar counts and every hand-written tie are *sourced* but not
*re-askable*, and the confidence rating is where that shows. And a scheduled job
is only a check if its exit code reaches the job: every step that pipes a check
through `tee` sets `shell: bash`, because the default shell drops the pipe's
status and a failed check reads as green (the vernacular run of 2026-10-15 did).

## What "native here" means, exactly

Every plant we list makes one claim before it makes any other: **this plant is
native to this region.** Everything else on a plant page — the caterpillar
count, the care note, the swap suggestion — is worthless if that claim is
loose. So here is the whole rule, in one place.

### 1. "Here" is an ecoregion, not a state or a country

A region is defined by the ecoregion codes it claims — EPA Level III over the
US, EEA biogeographical regions over Europe — plus a coarse box that decides
things offline. A plant native *to the state* but not *to this ecoregion* does
not qualify. That is why the Southern California list stops at the mountain
crest and a Palm Springs spot gets no list rather than a chaparral one, and why
the Mid-Atlantic list declines the Corn Belt ecoregions its box happens to
overlap. `src/data/region.*.ts` records the claimed codes and the deliberate
exclusions, one comment per region.

### 2. A named authority must assert it, for that ground

Not occurrence data, not "it grows there". Occurrence records say a plant was
*seen* somewhere, which is equally true of an escaped ornamental. The claim
comes from a flora or checklist, and the ladder is:

1. **The national or regional flora for that place**, where one exists — USDA
   PLANTS in the US, with OregonFlora, the Burke Herbarium, the Atlas of Florida
   Plants and the IRC for regional detail; TAXREF/INPN and Tela Botanica's BDTFX
   in France.
2. **Kew's World Checklist of Vascular Plants** where no national flora is
   machine-readable — Ireland's list rests on it outright.

Each row names what it stands on in its own `basis` string, which the plant page
prints. A row with an empty `basis` is a bug, and the audits fail on it.

### 3. Introduced does not become native with time

Naturalised, long-established, "it's been here for centuries", planted by the
Romans — none of these make a plant native. Ireland is the worked example: beech
and sycamore look like they belong and are introductions, and the region's own
note says so. The catalog carries the species as floras circumscribe them —
species and subspecies binomials, no cultivars and no nativars.

### 4. Where the claim can be re-asked, it is — and the answer is dated

A citation is a sentence somebody typed; it cannot go stale visibly.
`npm run native:check -- --region <id>` re-asks Kew's checklist about every row
in a region and commits the verdict with a date to `data/sources/wcvp/`. All
seventeen regions are covered, and `native-check.test.ts` fails a pull request
that ships a row with no verdict on record — a plant added or renamed since the
last check, or a region never checked. `npm run native-evidence` reduces the
snapshots to `src/data/native-evidence.json` (the same test holds the two in
step), and **the plant page shows the result** — the authority, the place, and
the month it was last checked.

### 5. The grain of the check is stated, never hidden

The checklist answers by TDWG level-3 area, which is a **state** in the US and a
**country** in Europe. So "native in Michigan" is a statement about the region;
"native in California" is not — one area covers the coast and the Mojave alike.
Where the area checked is wider than the region, the plant page says so in
words. A weak check is admitted; a weak check dressed as a strong one is not.

### 6. A disagreement is recorded, not smoothed

A world checklist and a regional flora will differ, and neither is automatically
right. Fifteen of 919 rows are in that position today — Kew calls *Penstemon
digitalis* introduced across the Mid-Atlantic, and does not record *Achillea
millefolium* in the west at all. Those rows still ship, and **their pages say
the checklist does not confirm them** rather than showing a clean bill. The
decision about what to do with a disagreement is editorial and belongs in the
region file; see [`data/sources/wcvp/README.md`](data/sources/wcvp/README.md).

### 7. Cross-checked means two checklists, and a region that isn't says so

Kew checks every region. A region is **cross-checked** once every plant it
ships is also put, by script, to a checklist kept by botanists working there —
the Burke Museum and OregonFlora, the Atlas of Florida Plants, the BSBI atlas,
VASCAN. `app/src/data/cross-checks.ts` lists them; `cross-checks.test.ts`
fails a region that claims one without a committed check covering every row.
Every other region carries a warning on its page until it has one.

### 8. Three kinds of source, not three of the same kind

A region ships on at least three sources spanning at least three of the five
jobs below, one of which must be an authority a script can re-ask. Two
recommendation lists that agree may simply share a blind spot, which is exactly
what happened when this rule was written.

## The sources

| Source | Used for | Access | Licence / terms | Verdict |
|---|---|---|---|---|
| **NOAA solar position algorithm** | Sun path & sun-hours, computed on-device | Reimplemented locally (`src/lib/solar.ts`) | Public-domain US Government work; the algorithm is published, not a service | ✅ Safe. No network, works offline. |
| **ISRIC SoilGrids** (`rest.isric.org`) | Soil texture, pH estimate | REST API, CORS-enabled, no key | CC BY 4.0 | ✅ Safe with attribution. Global coverage; presented as *coarse* (250 m grid). |
| **USGS 3DEP / EPQS** (`epqs.nationalmap.gov`) | Elevation, derived slope | REST point query, no key | US Government public domain | ✅ Safe. CORS can be flaky → treated as best-effort. |
| **Open-Meteo** (`archive-api.open-meteo.com`) | Rainfall + winter-low temp → hardiness zone | REST API, no key | CC BY 4.0; free for non-commercial and commercial use | ✅ Safe with attribution. |
| **Open-Meteo Geocoding** (`geocoding-api.open-meteo.com`) | Town/ZIP → coordinates (the no-GPS location fallback) | REST API, no key, CORS-enabled | CC BY 4.0 (GeoNames-backed) | ✅ Safe with attribution. Towns and postal codes only, not street addresses — which matches the pipeline: soil, climate, and ecoregion data are all coarser than an address anyway. |
| **OSM Nominatim reverse geocoding** (`nominatim.openstreetmap.org`) | Coordinates → nearest town name, shown instead of raw lat/lon | Free REST API, no key, CORS-enabled | Data ODbL, © OpenStreetMap contributors (already credited for the map tiles); [usage policy](https://operations.osmfoundation.org/policies/nominatim/) allows light use — this is one request per explicit user action, never autocomplete or polling | ✅ Display-only nicety, and not a new provider — the app already depends on OSM. No verdict, lookup, or stored datum depends on it; every caller falls back to coordinates when it fails. |
| **iNaturalist API** (`api.inaturalist.org`) | "Growing near you": real, research-grade photos of a recommended plant, observed close to the user *or* anywhere inside a region it's native to (`lib/inaturalist.ts`); and "See it near you" on a wildlife page: research-grade sightings of a native animal near the user *or* in a region it's found in (`lib/wildlife-sightings.ts`) | REST API, no key, CORS-enabled; called **directly from the browser** so iNaturalist sees the user's request and our app origin in the `Referer` (browsers forbid a custom `User-Agent` from `fetch`, so the referrer is our identification — a reason *not* to proxy it) | Content is contributor-owned; every observation and photo carries its own licence. [API terms](https://www.inaturalist.org/pages/api+recommended+practices) ask for attribution and light use | ✅ **Display-only, native-scoped, with per-item attribution, and rate-respecting by design.** We only ever ask about plants our own data vouches for. Two lookups, same guarantee: a **point** query (the user's spot + radius), and a **region** query bounded by an Indigene region's coverage box (`swlat/nelng/…`) so a plant can be looked up where it's native even when you're not there. Both are scoped to that region's native taxa (`taxon_id=…`), so a non-native garden escape or invasive is never fetched, cached, or shown — and the layer additionally drops anything not in our catalog. Outside a covered region, or for a plant our data doesn't list as native there, we showcase nothing rather than dress up a stray sighting as a local native. We keep only photos that carry an explicit CC licence (dropping "all rights reserved"), show each photo's observer + licence credit and a link to the record, and credit iNaturalist on the section. One request per area (per spot-cell or per region), then cached in IndexedDB (trimmed to taxon id + photo links) and indexed by taxon — so browsing many plants in one area is a single call, never per-plant polling. The wildlife layer works the same way and makes the same attribution and freshness promises, with one difference: the catalog carries no numeric id for an animal, so it identifies the creature by the scientific name already in the catalog, resolving it to a taxon id at request time (`resolveTaxon`, which follows iNaturalist's synonymy and fails safe — an unresolvable name shows nothing, never the wrong animal). The query is pinned to that one taxon, so only the asked-for creature is ever fetched, cached, or shown. No verdict or ranking depends on it. |
| **NatureServe & IUCN Red List conservation statuses** (via `api.inaturalist.org`) | The one-line "somebody has assessed this, and it isn't doing well" note on a plant's or an animal's page — the rank as published (`S2`, `G3G4`, `EN`), the body that published it, and what to do instead of taking one from the wild | Harvested **at build time** by `app/scripts/conservation.mjs` from iNaturalist's `conservation_statuses` field and committed to `app/src/data/conservation.json`; nothing is fetched at page-view time | The ranks are factual assessments published by NatureServe and the IUCN; iNaturalist relays them and names the authority on each one, which is what we reprint | ✅ **Integrated, and deliberately narrow.** A rank is a fact about a *place* and does not travel: 136 of 368 subjects carry a worrying rank somewhere on earth — white oak is S1 in Nebraska while being the Mid-Atlantic's best tree, common hawthorn is CR in Finland while our own data calls it an impostor. So only two things are kept: a **global** assessment (IUCN, or a NatureServe G-rank), which is about the species itself, and the rank in the **one state or province a region mostly is**, found by grid-sampling the region's box rather than by taking every place its corners clip. Eleven subjects survive that. Nothing here is a badge and nothing here filters or ranks a plant list — a red pill on a plant we recommend planting is an invitation to go and dig one up, which is the opposite of the point. |
| **USDA hardiness zones** | Zone label | *Derived locally* from Open-Meteo minimum temperatures using the USDA 10°F/zone definition | Zone *definition* is public; the official USDA GIS layer has its own terms | ✅ We compute the zone rather than depend on the map service, which sidesteps the licensing question. |
| **USDA PLANTS Database** | Native status, distribution | Referenced for the seed data | US Government public domain | ✅ Safe. |
| **Tallamy host-plant counts / NWF Native Plant Finder** | Lepidoptera host-species counts (the host score) | Used to populate the seed dataset by genus | ⚠️ The underlying research (Narango, Tallamy et al.) is published science; the NWF tool's database is not offered under an explicit open-data licence | ⚠️ **Facts, used at genus level, with attribution.** Host *counts* are factual figures from published ecology, cited in each row's `basis`. We do not copy NWF's database wholesale or mirror their tool. If NWF later asserts terms, the counts can be re-sourced from the primary literature. Flagged here rather than assumed safe. |
| **Lady Bird Johnson Wildflower Center** | Size, bloom, culture notes | Referenced for the seed data | Educational reference; individual facts (mature size, bloom month) are not copyrightable | ✅ Facts referenced, not text copied. |
| **USFS Native Plant Network — Propagation Protocol Database** (`npn.rngr.net`) | Propagation & seed-saving method per plant ("how to make more of it") | Referenced for the propagation notes | USDA Forest Service / RNGR resource; individual propagation facts (needs cold stratification, roots from hardwood cuttings) are not copyrightable | ✅ **The dependable propagation anchor.** Method facts referenced per row (`propagation.basis`), written in our own plain words; we don't copy any protocol's prose. Each method term is glossed inline in `lib/plain.ts`. |
| **USFS Woody Plant Seed Manual** (Agric. Handbook 727, Bonner & Karrfalt 2008) | Seed handling for trees & shrubs (stratification weeks, scarification, cleaning) | Referenced for the woody-plant propagation notes | US Government public domain | ✅ Safe. Public-domain federal handbook; the standard reference for woody-plant seed. |
| **OregonFlora / Oregon Flora Project** | PNW native status, range, culture (west-side dataset); the Oregon Vascular Plant Checklist calls every taxon native or exotic, statewide | Referenced for the PNW seed data; the checklist (v2.4) downloaded by a person and committed facts-only as `data/sources/pnw-flora/oregonflora.csv` | Facts (native status, range, size) are not copyrightable; the site/text is. Its `robots.txt` admits only the big search engines, so no script fetches it | ✅ Facts referenced, read by a person. |
| **Burke Herbarium Image Collection (WTU), U. of Washington** | PNW native status & distribution | Referenced for the PNW seed data | Herbarium records; individual factual data are not copyrightable | ✅ Facts referenced. |
| **Flora of the Pacific Northwest Checklist (Burke Museum, U. of Washington) + Consortium of PNW Herbaria county lists** | PNW native status (the checklist of *Flora of the Pacific Northwest*, 2nd ed.) and west-of-the-crest presence, county by county | Both tab-delimited downloads read by `npm run pnw:checklist`; committed facts-only as `data/sources/pnw-flora/pnw-checklist.csv` | Site © Burke Museum, all rights reserved; native status and distribution are facts. No `robots.txt` on the checklist; the herbaria's only blocks thumbnails | ✅ Facts referenced; raw downloads git-ignored. |
| **Regional checklists: Michigan FQA (U-M Herbarium/MNFI 2014), Flora of the Chicago Region FQA (Wilhelm & Rericha 2017), Illinois FQA (Taft et al. 1997), New Jersey FQA (NJDEP 2019), Pennsylvania Vascular Plant List (PNHP), BSBI Plant Atlas 2020 native statuses, Checklist of the NZ Flora 2026, Auckland Council TR2025/6** | Second native-status check for Northern Michigan, Chicago, the Mid-Atlantic, Ireland and Auckland | One file each, read by `npm run floras`; only the verdict on each shipped plant is committed, as `data/sources/regional-floras/<region>.json` | BSBI, the NZ Checklist and TR2025/6 are CC BY 4.0; the FQA databases and PNHP list state no licence and are facts. None is shut out by robots.txt | ✅ Facts referenced; raw downloads git-ignored. |
| **E-Flora BC (UBC)** | PNW native status & range (northern edge) | Referenced for the PNW seed data | Facts referenced, not prose | ✅ Facts referenced. |
| **Atlas of Florida Plants (USF Institute for Systematic Botany)** | Florida native status & distribution, county by county | Referenced for the Florida seed data; a region's native taxa exported by a person and committed facts-only as `data/sources/atlas-florida/<region>.csv` | Individual distribution facts are not copyrightable. Its `robots.txt` shuts out AI agents by name and keeps every script off search results and exports, so no script here fetches it | ✅ Facts referenced, read by a person. |
| **Florida Native Plant Society (FNPS) / UF-IFAS / FANN** | Florida native status (a society's claim, corroborated by the Atlas and Kew) and culture: nursery availability, light, moisture, soil, zones. Nursery availability is never evidence of native status | Referenced for the Florida seed data; FNPS plant pages read by `npm run harvest:fnps` as a shortlist | Publications © and pages "All Rights Reserved"; we keep the factual associations, not the prose. `robots.txt` allows it (`ai-input=yes`) | ✅ Facts referenced; raw harvest git-ignored. |
| **Institute for Regional Conservation — "Natives For Your Neighborhood" (IRC)** | South-Florida native status, range & culture | Referenced for the south-Florida seed data | The largest south-FL native database; individual facts are not copyrightable | ✅ Facts referenced. |
| **Xerces Society regional lists (incl. Maritime NW)** | Pollinator / establishment context, both regions | Referenced | Publications are copyrighted; we use the factual associations, not the prose | ✅ Facts referenced. |
| **USFS Silvics / Fire Effects Information System (FEIS)** | Size / growth for trees (esp. PNW conifers) | Referenced | US Government public domain | ✅ Safe. |
| **EPA Level III/IV Ecoregions** (Omernik) | Ecoregion label (Level III + finer Level IV) + US region selection + the **drawn boundary** on each US region page | Live point query to the EPA ArcGIS service (`gispub.epa.gov/.../USEPA_Ecoregions_Level_III_and_IV`), best-effort; the same service's Level III polygon and state layers are queried **at build time** by `app/scripts/build-region-maps.mjs`, which commits one small SVG per region to `app/public/maps/` | US Government public domain | ✅ **Integrated.** Real Level III/IV names on the confirm screen and used to refine region selection; falls back to the coarse box (marked "(broad)") offline/outside CONUS. The region maps are static files — no map library, no tile host, nothing fetched from EPA at page-view time. See `docs/ecoregion-plan.md`. |
| **EEA Biogeographical Regions of Europe** (2016) | Ecoregion label + European region selection (Atlantic / Continental / Alpine / Mediterranean…) | Live point query to the EEA ArcGIS service (`bio.discomap.eea.europa.eu/.../BioRegions/BiogeographicalRegions_WM`), best-effort | **CC-BY 4.0** (© European Environment Agency; admin boundaries © EuroGeographics) | ✅ **Integrated.** The Europe-side analogue of EPA ecoregions: picks/refines the France region and labels the confirm screen; falls back to the coarse box offline. Attribution: "EEA Biogeographical Regions of Europe (CC BY 4.0)". Layer 0 + the `short_name` field are confirmed against the live service (`data/sources/eea-biogeographical-regions/probe.json`). The same layer is queried at build time for the drawn boundary on each France region page (`app/scripts/build-region-maps.mjs`). See `docs/france-localization-plan.md`. |
| **CEC North American Terrestrial Ecoregions, Level III** (2021) | Ecoregion label + region selection **north of the US border**, and the drawn boundary on any region that crosses one | Live point query to the CEC's ArcGIS Online service (`services7.arcgis.com/…/NA_Terrestrial_Ecoregions_Level_3`, layer 3), best-effort; the same layer is queried **at build time** by `app/scripts/build-region-maps.mjs` | **CC BY 4.0** (© Commission for Environmental Cooperation) | ✅ **Integrated.** The one classification here that doesn't stop at a national border, so it is what answers for the Pacific Northwest's Canadian half — the EPA is asked first inside the US and this is asked when it declines. Codes are nested (`7.1.7`), a separate space from the EPA's `1`–`84`. CORS confirmed; the CEC's own `gis.cec.org` serves 403, so this ArcGIS Online copy (published by the CEC) is used. Attribution: "CEC, North American Environmental Atlas — Ecological Regions, Level III (2021), CC BY 4.0". See `data/sources/cec-ecoregions/README.md`. |
| **VASCAN** — Database of Vascular Plants of Canada | Verification only: `establishmentMeans` per province, for a region whose list crosses into Canada | Darwin Core Archive (`data.canadensys.net/ipt/archive.do?r=vascan`), read offline by `npm run vascan:check` | **CC BY 4.0** (Canadensys) | ✅ **Integrated as a check.** Nothing from VASCAN ships in the app; it is the authority the Pacific Northwest's British Columbia claim is tested against. Distribution is recorded on the taxon that has it, so each name is rolled up over its varieties and synonyms (`app/scripts/_vascan.mjs`) — a rollup that misses one reports a plant as not native, which it did. Separate from the *French names* refusal below, which still stands: that is about `noms français normalisés` in an fr-FR table, not about where a plant grows. |
| **RESOLVE Ecoregions 2017** (Dinerstein et al., *BioScience* 2017) | Ecoregion label + region selection south of the equator; drawn region boundaries | Live point query to Esri's hosted copy (`services.arcgis.com/.../Resolve_Ecoregions/FeatureServer/0`), asked only when `lat < 0`; at build time, the publisher's shapefile (`storage.googleapis.com/teow2016/Ecoregions2017.zip`, 149 MB) converted by `npm run resolve:fetch` | **CC-BY 4.0** | ✅ **Integrated.** Same job as EPA/EEA for the southern regions; `code` is the numeric `ECO_ID`. Layer, fields and CORS confirmed live (`data/sources/resolve-ecoregions/probe.json`); the local shapes agree with it on all 12 probe cities. Auckland & Northland selects on ECO_ID 173. Attribution: "RESOLVE Ecoregions 2017 (CC BY 4.0)". |
| **Plant-SyNZ** (Manaaki Whenua – Landcare Research) | Caterpillar-host counts (`hostLepCount`) for New Zealand regions | Host-plant reports from `plant-synz.landcareresearch.co.nz`, fetched and cached by `npm run host-counts:nz` | © Landcare Research, no open licence; we keep derived counts and the species names behind them, with attribution | ✅ **Integrated.** Native Lepidoptera with reliability ≥ 7 (Plant-SyNZ's own threshold for good evidence of breeding), counted per genus across NZ native species, like the US and European figures. Counts and moth names in `data/sources/plant-synz/host-counts.json`. |
| **HOSTS** (Natural History Museum, doi:10.5519/havt50xw) | Caterpillar-host counts where no national source exists | NHM Data Portal datastore API, the whole table fetched by `npm run hosts:fetch` | **CC0** | ✅ **Integrated for the Kantō Plain**, whose `hostLepCount` is HOSTS' Japanese field records per genus, laboratory rearings excluded (`data/sources/hosts/`); `host-counts.test.ts` holds every row to the committed count. Country-level only. Measured elsewhere: usable for Australia (Eucalyptus 257, Acacia 118), India, Brazil and East Africa; too thin for the Cape's fynbos genera, near-empty for Argentina. |
| **Natural Earth** (1:50m admin-0 countries) | Country outlines on the region-boundary maps — the coastlines and borders that make a shaded ecoregion recognizable as a place | Fetched **at build time** by `app/scripts/build-region-maps.mjs`; only the outlines inside each map's frame survive into the committed SVG | **Public domain** (no permission needed, no attribution required — though it's given here) | ✅ Safe. Build-time only: the app never contacts Natural Earth, and the boundaries are cartographic context, never used to decide a plant list. |
| **Tela Botanica — BDTFX** (Base de Données des Trachéophytes de France métropolitaine) | Native status, accepted names & French vernacular names for the France seed data | Referenced for all four France lists (Atlantic, Continental, Mediterranean, Alps) | Reference taxonomy; individual facts are not copyrightable | ✅ Facts referenced. |
| **INPN — Inventaire national du patrimoine naturel (MNHN)** | French native/indigénat status, distribution, protection status, and the named plant↔insect ties on the French wildlife pages | Referenced for all four France lists | National inventory; individual distribution facts are not copyrightable | ✅ Facts referenced. Bluebell etc. bought as cultivated stock — never wild-dug where protected. |
| **European Lepidoptera–Plant matrix** (Gaytán et al. 2026, *Ecology & Evolution* [doi:10.1002/ece3.73004](https://doi.org/10.1002/ece3.73004)) | The European `hostLepCount` — Lepidoptera host-species counts per plant genus (the Tallamy/NWF equivalent for Europe) | Dataset downloaded from the DOI into `data/sources/eu-lep-plant-matrix/` (git-ignored) and reduced by `app/scripts/build-host-counts.mjs` to a committed `host-counts.json` | **CC-BY 4.0**, machine-readable | ✅ **Integrated.** 5,152 Lepidoptera × 3,275 plants, all Europe, species-level, and it records **larval hosts** (the dataset's README says so) — which is what `hostLepCount` claims. Counted at **genus** level, so European figures sit on the same scale as the US Tallamy ones and the shared `HOST_ANCHOR` (520) still holds — the top European count is 391, so **no US score moved**. Members are filtered to those growing in the region's European zone *and* native to Europe, so a native plant isn't credited with caterpillars recorded only on introduced ornamental relatives (native honeysuckle: 57, not 111). Both figures are kept in `host-counts.json` and named in each row's `basis` where they differ. Cleaner terms than NWF. See `docs/host-counts-plan.md`. |
| **DBIF v2** (CEH/BRC *Database of Insects and their Food Plants*) | GB cross-check for the European host counts — ships a per-plant "insect species richness" file | *Identified, not yet run* — the intended independent check on the Gaytán counts | **Open Government Licence** ("Contains data supplied by NERC") | ⏳ Safe with attribution, and still the open follow-up. Great Britain only, but the Atlantic-France flora overlaps almost entirely, so it can corroborate our genus counts without sharing the Gaytán dataset's assumptions. Deliberately deferred (`docs/host-counts-plan.md` §8): no shipped number depends on it. |
| **BRC DBIF / Southwood foliage-insect rankings** | Formerly the basis for the *interim* France host-count estimates | *No longer used for any shipped number* | Facts referenced, not prose | ✅ **Retired.** The France rows now carry counts computed from the Gaytán matrix above, so these rankings no longer stand behind any figure in the app. DBIF v2 (row above) remains the intended independent cross-check of those counts; it has not been run yet. |
| **RHS "Plants for Pollinators", Buglife, Plantlife, Woodland Trust, Butterfly Conservation** | Pollinator value, propagation, notable wildlife ties for the France seed data | Referenced for all four France lists | Publications © ; we use the factual associations, not the prose | ✅ Facts referenced. |
| **Kew WCVP, widened to every region** | The native-status check all twelve regions can be re-asked against — `npm run native:check -- --region <id>`, previously Ireland only | GBIF checklist dataset, one call per taxon, committed per region to `data/sources/wcvp/` | CC BY 4.0 (RBG Kew) | ✅ **The third kind of source the society lists could not be.** They are recommendation lists and cannot settle range; the one with a flora tier has no Douglas-fir in Portland. WCVP answers everywhere at the same grain. Scope follows TDWG level 3, so it is state-fine in the Mid-Atlantic and country-coarse in France — recorded per region in the folder README, and a coarse area is still admitted because it catches the plant that is not native to the country at all. Fifteen flags over 919 rows in seventeen regions; none acted on, because a disagreement between Kew and a regional flora is editorial. |
| **National Audubon Society — Plants for Birds** (`audubon.org/native-plants`) | **Audit only, nothing shipped.** The first outside list of the same *kind* as ours — native plants curated for gardeners — used to ask two questions our occurrence-based tooling cannot: which of their picks a region of ours lacks, and whether our native claims survive a source that did not help write them | Harvested **once, by hand** (`cd app && npm run harvest:audubon`) into `data/sources/audubon-plants-for-birds/raw/`, which is **git-ignored**; reduced by `npm run societies` to a committed per-region snapshot of the verdict on *our own rows* | ⚠️ Their plant data comes from **BONAP**, whose row below this one is a standing ⛔ | ⚠️ **Deliberately not embedded.** Their curated tier and their county flora are two different kinds of list and are never pooled: the flora is used only to check native status, never to count a gap. The raw harvest stays out of the repo precisely because it is BONAP-derived — what we commit is the same shape as `wcvp/`, a record of what an upstream said about the rows *we* wrote, plus the genera we lack. Known limits are recorded in the folder README and bound what the comparison may claim: western coverage is much weaker than eastern (their Portland flora has no Douglas-fir), the bird groups on a card are capped at five, and generic limits differ from ours (`Berberis`/`Mahonia`). Nothing in the app reads it and no shipped number depends on it. |
| **Lady Bird Johnson Wildflower Center — Recommended Species by State** (`wildflower.org/collections`) | **Audit only, nothing shipped.** The second society benchmark, added because the first (Audubon, row above) is unusable west of the Rockies. Per-state recommendation lists, already split into CA north/south and FL north/central/south | Harvested by hand (`cd app && npm run harvest:wildflower`) into a **git-ignored** `raw/`; reduced by `npm run societies` to a committed per-region snapshot of the verdict on *our own rows* | Individual facts (which species a state list names) are not copyrightable; the Center is already cited above as a reference for size/bloom/culture | ⚠️ **Three limits, all stated in the folder README and enforced by the report.** It is a *recommendation* list with no flora tier, so absence never means "not native" — it means they didn't recommend it, and snowberry and camas are both absent from the Washington list. It is *state*-scoped, wider than any region we ship, so the gap column over-counts. And it is *not fully independent*: we already reference the Center for culture notes, so only the species **selection** is outside evidence. Nothing in the app reads it. |
| **USDA PLANTS county distribution** (`plantsservices.sc.egov.usda.gov`) | County-level distribution — the open answer to the county-resolution question the BONAP row below has always pointed at. **Found and documented, not yet built** | Undocumented endpoint: `POST /api/PlantProfile/getDownloadDistributionDocumentation` with `{"masterId": <the profile's numeric Id>}`, returning CSV. Every other key shape returns a header and no rows, which reads as "no distribution" — hence `docs/source-ledger.md` writing it down | US Government **public domain** | ⏳ **The best open move left, with one limit stated up front.** It is a *distribution*, not a native status: USDA asserts native status at lower-48 level, so this says where a plant occurs and cannot name a county where it is introduced. Paired with a native-status authority it tightens exactly where ours is weakest — "Kew says native in California" plus "recorded in Los Angeles, Orange and San Diego" is a much closer claim about a Los Angeles garden. Needs a hand-written county list per region, and an honest note where a county straddles the line (San Bernardino and Riverside are half cismontane, half desert). |
| **BONAP county distribution** | County-level native status | *Not yet integrated* | ⚠️ BONAP maps have restrictive reuse terms | ⛔ **Do not scrape or embed.** Phase 2 should use USDA PLANTS county data (public domain) for county resolution instead. Noted so we don't build on it by accident. |
| **Basemap tiles** (for the location map) | — | *Not used* | OSM/other tile terms + offline concerns | ⏳ Phase 1 uses a schematic metric grid instead of external tiles, to stay offline-first and avoid tile-usage terms. |

## Wildlife relationships (browse-by-wildlife)

The browse-by-wildlife feature names the specific **native** insects and animals
each plant supports and how (larval host vs. nectar/berries/seeds/shelter). Two
rules govern the data (`app/src/data/wildlife.ts`), both enforced by a dev-time
audit (`app/src/lib/wildlife.ts` → `auditSupport`):

1. **Every listed animal is itself native** (`Wildlife.native` is the literal
   type `true`, with a sourced `nativeBasis`). The introduced European honey bee
   (*Apis mellifera*) is deliberately excluded — the point is native plants
   feeding native wildlife.
2. **Every plant↔animal tie cites a reliable source** (`SupportLink.basis`); the
   audit rejects a tie with no source.

Each tie also records **how** the plant helps (`support`: larval host, nectar,
berries, seeds, grazing — leaves, shoots or buds the animal eats — or shelter) and **how much the animal depends on it**
(`reliance`: `sole` = obligate/no substitute, like a monarch on milkweed or an
atala on coontie; `narrow` = a specialist with only a few options; `broad` =
one of many, the default). The make-or-break `sole` ties are surfaced first and
flagged in the UI, so "milkweed is the monarch's *only* host" reads differently
from "cherry is *one of* the tiger swallowtail's trees" — a distinction that
previously lived only in prose.

Both are shown in the UI, with authority names linked out
(`app/src/data/sources.ts`, rendered by `components/citation.ts`). As with the
plant data, we reference **factual ecological associations** (which animal uses
which plant), written in our own plain words — not any source's prose.

| Source | Used for | Access | Licence / terms | Verdict |
|---|---|---|---|---|
| **Butterflies and Moths of North America (BAMONA)** | Butterfly/moth identity, native status, host plants; the per-species **deep link** (`/species/Genus-species`) | Referenced; species URL built from the binomial | Records are user/expert-contributed; individual factual associations are not copyrightable | ✅ Facts referenced; deep-linked to the species page. |
| **Cornell Lab of Ornithology — All About Birds** | Bird identity, diet/food facts; the per-species **deep link** (`/guide/Common_Name`) for single-species entries | Referenced; guide URL built from the common name | Educational reference; individual food/diet facts are not copyrightable | ✅ Facts referenced; deep-linked where a single species exists (groups link to the site). |
| **Xerces Society** | Pollinator & specialist-bee associations, host records | Referenced | Publications © ; factual associations used, not prose | ✅ Facts referenced. |
| **Fowler & Droege — Pollen Specialist Bees of the U.S.** | Which native bees are pollen-specialists on which plant families | Referenced | Published dataset; factual associations used | ✅ Facts referenced. |
| **USGS Native Bee Inventory & Monitoring Lab** | Native-bee identity & status | Referenced | US Government public domain | ✅ Safe. |
| **NWF Native Plant Finder / Tallamy** | Lepidoptera host associations (same source as the host score) | Referenced | ⚠️ see the host-count row above | ⚠️ Factual associations, attributed. |
| **Lady Bird Johnson Wildflower Center** | Nectar/host/wildlife-value notes | Referenced | Facts referenced, not prose | ✅ Facts referenced. |
| **INPN — Inventaire national du patrimoine naturel (MNHN)** | The **European** side of this layer: butterfly/moth identity and native status, and their documented larval food plants (Cleopatra on buckthorn, two-tailed pasha on strawberry tree, large blue on wild thyme, small blue on kidney vetch…) | Referenced for the four France regions | National inventory; individual factual associations are not copyrightable | ✅ Facts referenced. The European counterpart to BAMONA above. |
| **Ligue pour la Protection des Oiseaux (LPO)** | French bird identity and diet/food facts behind the European bird ties (winter thrushes, Mediterranean warblers, conifer-seed finches, nutcracker, black grouse) | Referenced | Educational reference; diet facts are not copyrightable | ✅ Facts referenced. The European counterpart to the Cornell Lab row above. |
| **GloBI — Global Biotic Interactions** (`api.globalbioticinteractions.org`) | **Finding** the ties in this layer: which named animals are recorded on the plants we already ship, in every region. Feeds `app/scripts/wildlife-candidates.mjs` → `docs/candidates/wildlife-<region>.md` + `data/sources/globi/wildlife-ties.json`, curated by hand into `data/wildlife.ts` | Open REST API, no key; queried at build time only — nothing in the app contacts GloBI at page-view time | Aggregate index CC0/CC-BY; **each contributed dataset carries its own terms**, and every record names the study it came from, so this is checkable rather than assumed | ✅ **Integrated, as a finder and never as a number.** Its host-count gate failed (life stage is on ~8% of records — `docs/us-host-counts-plan.md` §2), so no score depends on it. Its *ties* gate passed: 100% of sampled observation records name a source study, and that study — trophiCH, EuPPollNet, HOSTS, the Avian Diet Database, Fricke & Svenning's frugivore network — is what each new tie's `basis` cites, not "GloBI says so". Two limits shape how it's used: GloBI is worldwide and barely georeferenced (2 records in 500 carry a coordinate), so **whether an animal actually lives in a region comes from iNaturalist and GBIF, never from GloBI**; and it proposes, it does not write — every blurb, support kind and reliance in the shipped catalog is still editorial. |
| **A checklist of European butterfly larval foodplants** (Dryad, [doi:10.5061/dryad.1vhhmgr12](https://doi.org/10.5061/dryad.1vhhmgr12)) | Cross-check for every European butterfly↔host-plant tie we assert | Referenced | Open data (Dryad) | ✅ Facts referenced. Distinct from the Gaytán matrix, which supplies the *counts*; this supplies the *named* butterfly ties. |
| **Observatoire des Galliformes de Montagne / Parc national de la Vanoise** | The black grouse↔bilberry dependence in the Alps list | Referenced | Monitoring programme publications; factual associations used | ✅ Facts referenced. |
| **Audubon (bird guide)** | Bird food & nectar associations | Referenced | Facts referenced | ✅ Facts referenced. |
| **UF/IFAS · Florida Native Plant Society · Florida Museum of Natural History** | Florida wildlife associations; the atala↔coontie relationship | Referenced | Facts referenced, not prose | ✅ Facts referenced. |
| **Monarch Joint Venture** | Monarch↔milkweed obligate relationship | Referenced | Facts referenced | ✅ Facts referenced. |
| **USDA PLANTS · USDA Silvics of North America** | Mast/berry wildlife value for trees & shrubs | Referenced | US Government public domain | ✅ Safe. |
| **USFWS · IUCN Red List · Smithsonian** | Native status of birds, mammals & the gopher tortoise | Referenced | Public-domain (USFWS) / factual status references | ✅ Facts referenced. |
| **NatureServe Explorer** (`explorer.natureserve.org/api`) | Re-asking native status per US state and Canadian province, for every animal tied in a North American region (`npm run wildlife:native`) | Open JSON API, queried at check time only | ⚠️ NatureServe's own terms; not yet reviewed for reuse. We commit only per-state verdicts, attributed | ✅ The finest grain we have for animals. It leaves a state off a species' record where nobody has ranked it there — most native bees — so the check then asks GBIF for records in that state, and an animal recorded there reads *no status*, not *absent*. |
| **UK Species Inventory, via the NBN Atlas** (`species-ws.nbnatlas.org`) | Establishment means (native / non-native) for every animal tied in Ireland and Scotland | Open API | ⚠️ The NBN Atlas's terms; not yet reviewed. We commit only the verdict, attributed | ✅ One answer for the whole UK, so a floor for both regions; GBIF occurrence records say whether the animal is found in the country at all. |
| **TAXREF — status in metropolitan France** | The `FR` column (present, endemic, introduced…) for every animal tied in the four French regions | Read offline from `data/sources/taxref/extract.json` (`npm run taxref:extract`) | Licence Ouverte / Etalab | ✅ The national reference, the same file the French names come from. |
| **GRIIS — Global Register of Introduced and Invasive Species** (one checklist per country, on GBIF) | A second opinion everywhere: an animal the regional authority missed as introduced still shows | GBIF API | CC BY 4.0 | ✅ National lists, so where NatureServe answers state by state, a native state outranks a national listing; where the grain is the same, a disagreement is recorded as *disputed*. |
| **DBIF — Database of Insects and their Food Plants** (Biological Records Centre, `dbif.brc.ac.uk`) | Re-asking every caterpillar-host tie in Ireland and Scotland (`npm run wildlife:ties`) | Its own search pages, one host at a time, a second apart; robots.txt sets no rule | © Biological Records Centre; factual associations, not prose | ✅ The British food-plant record. Older taxonomy (*Neozephyrus quercus*, *Inachis io*), so it is asked under every name GBIF gives the insect. It predates the split of the cryptic wood white from the wood white, so it can't confirm that one's hosts. |

**On the deep links.** Authority names link to each source's canonical page.
Species-level deep links use two well-established, deterministic schemes —
BAMONA `…/species/Genus-species` for insects and All About Birds
`…/guide/Common_Name` for single-species birds — built from the animal's own
name (`speciesRecordUrl`). These URL *paths* were **not machine-verified from
the build environment** (its egress policy blocks outbound web hosts); each site
returns a searchable page if a slug ever drifts. Group entries (e.g. "Jays,
turkeys & woodpeckers") and two-species entries have no single record and link
to the authority instead.

## Look-alikes (the "don't confuse it with" layer)

Each plant page can name the impostors it gets mistaken for and how to tell them
apart (`app/src/data/lookalikes.ts`), with the same two rules the wildlife layer
has, enforced by a dev-time audit (`app/src/lib/lookalikes.ts` →
`auditLookalikes`): **every tie cites a source**, and **every tell fills in both
sides** — describing only the native is half a sentence.

**Where this data comes from is different from every other layer, and worth
being blunt about.** Host counts have NWF/Tallamy and the Gaytán matrix; names
have TAXREF and Tela Botanica; identity has IPNI. *"These two plants get confused"* is
nobody's dataset. Nobody publishes it as a table, because it isn't a property of
a plant — it's a property of the mistake people make. So this layer is
hand-authored from the places that **do** publish it, all of them the same kind
of institution the rest of the catalog already leans on.

Two of them come closer to a dataset than the rest, and are the first place to
look when adding a tie: the **CABI Compendium** datasheets carry a
*"Similarities to Other Species/Conditions"* field, and **EPPO** and the **OFB
Centre de ressources EEE** carry the same idea as *« risque de confusion »*.
They are per-species prose in a named field rather than a table anyone can
download — but a named field across thousands of species is as structured as
this subject gets, and it is checkable one row at a time, which is how every
other claim in this repo is checked.

| Source | Used for | Access | Licence / terms | Verdict |
|---|---|---|---|---|
| **Extension services** — Penn State, Ohio State, WSU, Oregon State, UF/IFAS | The core of the layer. Their "invasive plants and their native look-alikes" bulletins are written for exactly this question, by the same land-grant system behind the horticultural data above | Referenced | Educational publications ©; identification *facts* used, never their prose | ✅ Facts referenced. |
| **OFB — Centre de ressources Espèces exotiques envahissantes** | The four France regions. Its species fact sheets carry an explicit **« risque de confusion »** section — the closest thing anywhere to a published look-alike field | Referenced | Public establishment; factual identification content used | ✅ Facts referenced. The French counterpart to the extension bulletins. |
| **Noxious weed boards & invasive-species councils** — Washington State NWCB, King County, Florida Invasive Species Council, Invasive Plant Atlas of the US | Which plants are invasive **in a given region** (`LookalikeLink.status`), plus the ID sheets weed crews use — misidentification is an operational problem for them, so they publish the tells | Referenced | Government/non-profit identification material; status facts used | ✅ Facts referenced. |
| **Herbaria & floras** — Burke Herbarium (University of Washington), Missouri Botanical Garden, Morton Arboretum, Tela Botanica, INPN | The characters themselves: opposite vs. alternate leaves, hollow vs. solid pith, milky vs. clear sap. The tells have to be *true*, not just repeated | Referenced | Factual morphology; not copyrightable | ✅ Facts referenced. |
| **EPPO Global Database** | European invasive status, which species the EU acts on, and the datasheet sections on species a taxon is confused with | Referenced | Public plant-health organisation | ✅ Facts referenced. |
| **CABI Compendium** (invasive species datasheets) | The nearest thing to a structured source: a *"Similarities to Other Species/Conditions"* field, per species, worldwide. The first place to check when a new tie is proposed | Referenced | Open-access datasheets; the factual comparison used, not the prose | ✅ Facts referenced. |
| **Bugwood / invasive.org** (Center for Invasive Species and Ecosystem Health, University of Georgia) | US ID guides whose species pages carry an explicit look-alike section, and the image library behind most extension bulletins | Referenced | Educational; identification facts used | ✅ Facts referenced. |
| **USDA Forest Service field guides & NRCS plant guides** | "Similar species" sections in the regional field guides for managing invasive plants | Referenced | US Government public domain | ✅ Safe. |
| **Go Botany** (Native Plant Trust) · **Flora of North America** | Where a tell has to survive a real key — FNA's couplets are the reason a tell says "hollow pith" rather than "looks different" | Referenced | Factual morphology; not copyrightable | ✅ Facts referenced. |
| **Xerces Society · Monarch Joint Venture** | The tropical-milkweed and butterfly-bush ties, where the mix-up has a documented cost to the animal | Referenced | Facts referenced | ✅ Facts referenced. |
| **ASPCA Animal Poison Control · Washington Poison Center** | The toxicity facts on the ties where getting it wrong is dangerous (sago palm, death camas, cherry laurel) | Referenced | Educational reference; toxicity facts used | ✅ Facts referenced. |
| **iNaturalist** — `identifications/similar_species` | **Corroboration, not authoring.** When an observation's community ID moves from one taxon to another, that is a recorded, counted mistake by a real person. `npm run lookalikes:check` asks iNaturalist whether it has recorded people making each mix-up we describe — and, with `--suggest`, which frequent confusions we say nothing about | Public API, no key; queried by the check script, never at page load | CC-licensed content; we read aggregate counts | ✅ Evidence, checked in CI-style runs like `reconcile.mjs`. |

**Why the iNaturalist check matters.** An expert saying two plants *can* be
confused is not evidence that people *do* confuse them. The community's
misidentification history is that evidence, and it flows the other way too: it
surfaces mix-ups no extension bulletin ever got round to writing up. The script
never gates the build — an unbacked tie usually means a garden plant nobody
photographs in the wild (dwarf firebush, lavandin), not a false claim.

### How invasive, and who says so (`LookalikeLink.listing`)

"Invasive" is one word for two very different plants. Himalayan blackberry
buries a Cascade clearing; narrowleaf firethorn turns up in a California canyon
now and then and mostly stays put. `listing` carries the difference, and it is
the one field in this layer that repeats somebody else's verdict rather than
writing its own — so it prints their category, in their words, with a link.

There is no single dataset. There is a single **protocol**: NatureServe's
*Invasive Species Assessment Protocol*, which scores ecological impact as High /
Medium / Low for "a nation, state, province, or ecological region" — the unit
this app is built on — and which the regional bodies below each apply to their
own ground.

| Source | Used for | Its own categories | Verdict |
|---|---|---|---|
| **Cal-IPC Inventory** (California Invasive Plant Council) | The California regions | High · Moderate · Limited, plus *Alert* and *Watch* | ✅ Authority. Published as one HTML table, so `listings:check` re-reads it in full. |
| **Virginia Invasive Plant Species List** (Dept. of Conservation & Recreation, Natural Heritage) | The Mid-Atlantic / Northeast Piedmont | High · Medium · Low, explicitly the NatureServe I-Rank | ✅ Authority. The list is also broken out by physiographic province, Piedmont among them. |
| **Florida Invasive Species Council** (FISC, formerly FLEPPC) | The two Florida regions | Category I (documented ecological damage) · Category II (increasing, damage not yet shown) | ✅ Authority. Revised at least every two years. |
| **Conservatoires botaniques nationaux** — *liste catégorisée des EEE du Grand Est* | Continental France | *EEE implantée* · *EEE émergente* · *potentiellement invasive* · *liste d'observation*, scored by the EPPO method | ✅ Authority, per *région*. |
| **INVMED** — the Mediterranean conservatories' lists (PACA, Occitanie, Corse) | Mediterranean France | *Majeure* · *Modérée* · *Émergente* · *Alerte* · *Non envahissante* | ✅ Authority, per *région*. *Alerte* is a watch flag, not an impact score, so it yields no level. |

**A weed class is not a severity, and the type refuses to let it become one.**
Washington lists Himalayan blackberry and English holly in the same noxious-weed
class, C. The blackberry is there because it is already in every ditch in the
state and requiring control would be asking the impossible; the holly is there
because it was listed in 2025 and is still early. Same class, opposite stories.
A weed class is a **management instruction** — what the law asks of you — and a
reader who infers a severity from the letter gets the blackberry exactly
backwards. So `LookalikeListing` is a union of two shapes: only the `impact` one
carries a level, and the `regulation` one has to say what the listing *asks*.

| Source | Used for | Access | Verdict |
|---|---|---|---|
| **Washington State Noxious Weed Control Board** · **Oregon Dept. of Agriculture** | What the law asks in the Pacific Northwest, printed as that and nothing more | Referenced | ✅ Facts referenced, as a `regulation` listing. Never a level. |

**No rank where nobody ranked.** A region whose ground nobody has assessed gets
no level, rather than one borrowed from a region that has one — the same
"wrong place" refusal that kept VASCAN out of the French names. Four ties are
blank today: three in Atlantic France, whose conservatory list we have no
reachable copy of, and cherry laurel around the Mediterranean, which INVMED
flags *Alerte* — a species to watch for, which is not a statement about how much
ground it takes. The page says so instead of guessing. That is a visible gap,
which is the point: a blank is an invitation to go and find the assessment, and
a borrowed number never is.

**`npm run listings:check` re-reads every one of them.** It asks each body for
its own list and compares, species by species, and it fails on **silence** —
unreachable, moved, or dropped from the list — exactly as loudly as it fails on
disagreement, on the rule `check-vernacular.mjs` set: a check that can only
report agreement isn't a check.

**Status is per region, never per plant.** Common ivy is a listed invasive in
North America and an ordinary native woodland climber in Atlantic France, where
it's on our own roster; Douglas-fir is a Pacific Northwest keystone and an
Alpine plantation crop. A catalog-level "invasive" flag would have to lie in one
of those places, so `status` lives on the tie and the audit refuses to let a
region call a plant introduced while its own native roster recommends it.

### Which ornamentals to cover (`npm run ornamentals`)

Deciding *which* non-native a region needs an answer for used to be a matter of
whoever noticed one. `swaps:coverage` cannot help: it walks `alternatives.ts` to
find natives with no swap story, and a plant with no row at all is invisible to
a report built from the rows. You cannot find an absence by reading the list it
is absent from.

| Source | Used for | Access | Licence / terms | Verdict |
|---|---|---|---|---|
| **iNaturalist** — `observations/species_counts` with `captive=true` | Ranking the plants people actually grow in each region's box, commonest first — the authoring queue for this layer | Public API, no key; run by hand, snapshot committed | CC-licensed content; aggregate counts read | ✅ **Finder.** Never a citation, never a row. |

An observation marked *captive/cultivated* is a plant somebody planted, so a
count of them inside a region's box is the closest thing there is to a census of
its gardens. Nobody publishes that table.

**Its two blind spots are worth stating, because both are large and systematic.**
The counts rank how often a plant is *photographed*, not how often it is
planted. First, nobody points a phone at a lawn: St. Augustine grass returns 122
observations in the Florida box against crape myrtle's 2,557, on ground where
turf covers millions of acres — so turf, bedding annuals and hedging are
undercounted by more than an order of magnitude. Second, and less obvious: **the
better an ornamental has escaped, the less of it this query sees.** A cultivated
observation is one somebody marked as planted, so once a species is common in
the wild most of its records are wild ones. Cherry plum in the Pacific Northwest
has 913 cultivated observations against 2,806 wild, and drops out of the top
thirty on the cultivated count alone — a tree sold in every nursery and planted
down whole streets, which Cal-IPC rates *Limited*. The queue under-ranks exactly
the ornamentals that have got loose. Those come in from the extension guides and
from the invasive lists instead; presence in the list is the real signal, and the
order is a strong hint.

**And a finder can propose a plant we have no business calling non-native.** St.
Augustine grass was the first thing this queue suggested for Florida turf, and
it does not have a row: the Flora of the Southeastern US records its nativity as
"interpreted as native or introduced in the area; its original range is probably
now impossible to determine". A catalog whose whole framing is *where it's
really from* cannot carry a plant whose answer is *nobody knows*. Bahiagrass —
South America, brought from Brazil in 1914 — has the row instead.

## Vernacular names (the localized plant & animal names)

A plant's name in French is **not a translation of its English name** — it's the
name the people who live with it gave it, recorded in a national reference list.
So Indigene *looks each one up* rather than translating it, and a taxon no list
has named displays its scientific name instead of an invented one. The lookup
layer is [`app/src/lib/names.ts`](app/src/lib/names.ts); the tables are
`app/src/locales/taxa.<lang>.ts`, and every row records which authority it came
from.

**The edition is `fr-FR` — French of France.** A reference list belongs to a
country, and the countries disagree: Québec's standard name for *Ribes
sanguineum* is "gadellier sanguin", France's is "groseillier sanguin"; a
*bleuet* is a blueberry in Montréal and a cornflower in Paris. A table that
quotes both speaks a French nobody speaks, so the locale is declared once (as
`LOCALE` in [`app/src/lib/i18n.ts`](app/src/lib/i18n.ts)) and the sources below
are France's.

| Source | Covers | Licence | Notes |
|---|---|---|---|
| **TAXREF** (INPN / Muséum national d'Histoire naturelle) — [referentiel-taxonomique-taxref](https://inpn.mnhn.fr/programme/referentiel-taxonomique-taxref) | the flora **and fauna** of France and its overseas territories; `frenchVernacularName` | Licence Ouverte / Etalab (open, attribution) | The authority for anything native to France, plants and animals alike — the outre-mer coverage reaching the Antillean flora too. Where several names are listed, the one the référentiel leads with is used. **Read from the official download first** — a person fetches `TAXREFv<N>.txt` in a browser (the site challenges scripts), and `npm run taxref:extract` commits the rows for the names we show (`data/sources/taxref/`), so the check reads the référentiel itself, offline, version named. Without an extract it falls back to GBIF's copy (checklist dataset `0e61f8fe-7d25-4f81-ada7-d970bbb2c6d6`). Either way the authority is TAXREF; the MNHN API that answered scripts until autumn 2026 is no longer an option. |
| **Tela Botanica — BDTFX / NVJFL** — [bdtfx](https://www.tela-botanica.org/bdtfx/) | flora of metropolitan France, with the vernacular names French botanists actually use | CC BY-SA 4.0 | Second French opinion on TAXREF for plants. Two hops: BDTFX resolves the scientific name to a `num_taxonomique`, NVJFL turns that into vernacular names. Ask the second hop only for columns it has: a request naming `conseil_emploi` (not one of them) gets an SQL error as text under a 200, which read as "no name" and made Tela look dark for a quarter until 2026-10-17. The check now counts a non-JSON 200 as its own kind of failure. |
| **Wikidata** — [wikidata.org](https://www.wikidata.org/) | `P1843` (taxon common name, `fr`) and the `fr` label | CC0 | Crosswalk of last resort, for taxa neither national list covers (the Caribbean and Florida species, a few insects). Already the hub `scripts/reconcile.mjs` resolves every taxon through, so the join is free. A `fr` label that is just the binomial is not a French name and is discarded. |

**Deliberately not used *for French names*: VASCAN** (Database of Vascular Plants of Canada,
[data.canadensys.net/vascan](https://data.canadensys.net/vascan/), CC BY 4.0).
It was, on the reasoning that Québec has named the North American plants the
French flora has no entry for. But its *noms français normalisés* are Canadian
French, and mixing them into an fr-FR table gives a reader two dialects at once —
"douglas de Menzies" beside "sapin de Douglas". It is the right authority for a
`fr-CA` edition, which is why it survives in `NameSource` scoped to that locale,
and the type system now keeps it out of the French one.

**How the claim stays honest.** The tables are hand-seeded from those lists, and
[`app/scripts/check-vernacular.mjs`](app/scripts/check-vernacular.mjs) re-asks
each authority and reports every row its own source doesn't back. It needs open
internet (all three hosts refuse the build sandbox's egress), so it runs
quarterly in CI — [`.github/workflows/vernacular.yml`](.github/workflows/vernacular.yml)
— and commits its snapshot to
[`data/sources/vernacular-names/`](data/sources/vernacular-names/). A
*disagreement* fails the job, and so does **an authority that answers nothing at
all**: a national reference can go quiet behind a changed header or a rate limit,
and a check that reads that as "no French name for any of these 258 taxa" has
stopped checking. A *gap* is not a failure, because plenty of North American
natives have simply never been named in French and showing the Latin is the
honest answer.

**Deliberately not used: machine translation.** It produces plausible names that
no reference list backs — exactly the confident fabrication this document exists
to prevent.

## Scaling the catalog: canonical taxonomy & distribution backbones

The seed lists are hand-authored today. To grow honestly to every U.S. region —
and eventually the world — we need a *canonical name spine* (so "the same plant"
means one thing across sources) and a *native-distribution source* (so "native
*here*" is a checkable fact, not our opinion). These are the sources to build on,
all either public domain or openly licensed with attribution:

**Taxonomic backbone (the name spine)**

| Source | Scope | Licence | Role |
|---|---|---|---|
| **World Checklist of Vascular Plants (WCVP)** / Plants of the World Online (POWO), Royal Botanic Gardens, Kew | Global | **CC BY 4.0** (downloadable via Kew's FTP + GBIF as a Darwin Core Archive) | **The recommended global spine.** Accepted names + synonymy for all vascular plants, expert-reviewed. |
| **GBIF Backbone Taxonomy** | Global | CC BY 4.0 | Stable `usageKey`s to reconcile any source's names to one id; the practical crosswalk hub. |
| **ITIS** (Integrated Taxonomic Information System) | Global, N. America–strong | US Gov **public domain** | TSN identifiers; good North American coverage, easy to redistribute. |
| **USDA PLANTS Database** | U.S. + territories | US Gov **public domain** | U.S. spine: the `Symbol` code (e.g. `QUGA4`), accepted names, growth habit. |
| **World Flora Online (WFO)** | Global | CC BY | Consortium successor to The Plant List; alternate/cross-check backbone. |

**Native status & distribution (the "native *here*" fact)**

| Source | Scope | Licence | Role |
|---|---|---|---|
| **WCVP native ranges** | Global, by TDWG "botanical country" (WGSRPD level 3 — a US state, a Canadian province, an island like Ireland) | **CC BY 4.0** | **The answer we use**, first, for every candidate: native-vs-introduced per region, expert-reviewed, and it carries its own synonymy. Read through the copy GBIF hosts (`scripts/candidates.mjs`, `scripts/check-native.mjs`). |
| **USDA PLANTS** | U.S., native status **for the whole Lower 48 at once** (`L48`, `AK`, `CAN`, `HI`, `PR`) | **Public domain** | A cross-check a human reads, never a filter — **measured, not assumed**: it calls black locust `L48: Native`, where WCVP knows it is introduced in Oregon, Washington and California. A region is not a country, so this cannot decide one. The `Symbol` remains our U.S. per-plant key. |
| **GBIF occurrences** (incl. research-grade iNaturalist) | Global point observations | CC BY / CC0 (per record) | Validate that a species actually occurs at/near a spot; ground-truth the range polygons. |
| **EPA Level III/IV Ecoregions** | U.S. | US Gov **public domain** | Real ecoregion boundaries that refine our coarse bounding boxes (integrated for US regions). |
| **EEA Biogeographical Regions of Europe** | Europe | **CC BY 4.0** | The Europe-side equivalent — integrated for the France region (Atlantic/Continental/Alpine/Mediterranean). |
| **CEC North American Terrestrial Ecoregions** | North America | **CC BY 4.0** | The continent-wide equivalent, and the only one that crosses a border — what a cross-border region is selected and drawn by. |
| **VASCAN** | Canada | **CC BY 4.0** | Native status per province. A check, not shipped data: it is what a list that reaches into Canada is verified against. |
| **RESOLVE Ecoregions 2017** (successor to WWF's Terrestrial Ecoregions of the World) | Global | CC BY 4.0 | The southern-hemisphere equivalent — integrated live in `site.ts` and, from a local copy (`npm run resolve:fetch`), in the map builder. |
| ~~BONAP county maps~~ | U.S. county | ⛔ restrictive | **Do not use** — reason unchanged (see table above). Use USDA PLANTS county data instead. |

**Wildlife-value inputs (the eco-score)**

| Source | Scope | Licence | Role |
|---|---|---|---|
| **European Lepidoptera–Plant matrix** (Gaytán et al. 2026) | Europe | **CC BY 4.0** | The Europe-wide Tallamy equivalent: species-level Lep×plant associations, aggregated to genus for `hostLepCount`. Canonical for European regions (integration pending). |
| **DBIF v2** (CEH/BRC) | Great Britain | **Open Government Licence** | Per-plant insect-richness cross-check for European counts; attribution "Contains data supplied by NERC". |
| **GloBI — Global Biotic Interactions** | Global | CC BY (aggregate; per-source) | Open API aggregating HOSTS, DBIF and more. **Tested and settled:** it cannot source the host *counts* (see `docs/us-host-counts-plan.md` §2), and it does source the named plant↔animal *ties* — see the wildlife-relationships table above. |
| **HOSTS — a Database of the World's Lepidopteran Host Plants** (NHM London) | Global | Free for research use; attribute | Primary-literature host associations to re-source the Lepidoptera counts globally, reducing reliance on NWF's terms-uncertain figures. |
| **Tallamy / NWF Native Plant Finder** | U.S., by ZIP | ⚠️ terms uncertain (flagged above) | Cross-check only; counts are used as published facts at genus level, cited per row. |
| **Xerces Society** regional lists | U.S. regions | prose © / facts usable | Pollinator & establishment associations. |

**Recommended approach.** Adopt **WCVP/POWO (CC BY)** as the global name spine and
native-range source, reconcile identifiers through the **GBIF backbone**, and take
**USDA PLANTS (public domain)** for its `Symbol` as our per-plant key — but not for
native status, which it publishes a country at a time (see the row above; this was
tested, not assumed). *Done:* WCVP answers first in the candidate finder, with
iNaturalist only for the names it has no row for and every shortlisted row naming
which of the two spoke — and it is what a shipped region's rows are re-checked
against (`npm run native:check`). Attribution for the CC BY sources (WCVP, GBIF, Open-Meteo,
SoilGrids, RESOLVE) is cheap and non-viral, so none of them can hold the app
hostage. This keeps every future region assembled from the same public backbones
the Phase-1 data already leans on, rather than from any single restrictive
provider.

## Principles applied

- **"Native" means native *here*.** Each seed dataset asserts native status at the
  state/ecoregion level for its own region (Pennsylvania / Mid-Atlantic; maritime
  Pacific Northwest; north/central Florida; subtropical south Florida & the Keys;
  the Atlantic biogeographical region of metropolitan France), not "native to a
  continent." The app picks the list from your coordinates — refined by the spot's
  real ecoregion when online (EPA Omernik in the US, EEA biogeographical regions in
  Europe) — and refuses to show another region's plants for an uncovered spot. That
  refinement is what splits Florida cleanly along the Southern Florida Coastal Plain
  (76) seam and keeps a Mediterranean or Alpine French point out of the Atlantic
  list; see `docs/ecoregion-plan.md` and `docs/france-localization-plan.md`.
  County-level status via USDA PLANTS is a Phase 2 item.
- **Facts vs. expression.** Mature sizes, bloom months, and host-species counts
  are facts and are cited per row (`basis` field). We reference them; we do not
  copy anyone's descriptive text or mirror a database.
- **When in doubt, it's optional.** Every live source degrades to `null` on
  failure, so no single dataset's terms can hold the app hostage.
- **Attribution.** SoilGrids and Open-Meteo (CC BY 4.0) are credited in-app on
  the welcome screen and here.

## Why MIT (not AGPL)

This is a civic/public-good tool built entirely on public data. The goal is the
widest possible reuse — by land trusts, extension offices, native-plant
societies, and other apps — with the least friction. AGPL's network-copyleft
would deter exactly those integrations. MIT maximizes adoption of a public good;
the data underneath is public, so the code should be too.
