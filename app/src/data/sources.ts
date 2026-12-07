// Source links for the wildlife layer. Two jobs:
//
//   1. SOURCE_LINKS — turn the authority names that appear in a `basis` /
//      `nativeBasis` string into links to that authority's canonical page, so a
//      citation is clickable, not just prose. Keyed by the exact name used in
//      the strings; the renderer (`components/citation.ts`) linkifies matches
//      and leaves everything else as text. Longest names must win over their
//      own prefixes ("Cornell Lab of Ornithology" over "Cornell Lab"), which
//      the renderer handles by trying longer names first.
//
//   2. speciesRecordUrl — a *deep* link to the animal's own record, built from
//      its name where a deterministic, stable URL scheme exists: BAMONA for
//      butterflies & moths (from the Latin binomial) and Cornell's All About
//      Birds for single-species birds (from the common name). Groups and
//      multi-species entries return null — there's no single record to point at.
//
// URLs here are authority landing pages and the two well-established species
// schemes; they were not machine-verified from this build environment (its
// egress policy blocks outbound web hosts), so treat a specific species path as
// best-effort — each site returns a searchable 404 if a slug ever drifts.
import type { Wildlife } from "../types";
import { SUPPORT } from "./wildlife";

export interface SourceSite {
  name: string;
  url: string;
}

// Authority name (as written in basis prose) → its canonical page.
export const SOURCE_LINKS: SourceSite[] = [
  { name: "Butterflies and Moths of North America", url: "https://www.butterfliesandmoths.org/" },
  { name: "BAMONA", url: "https://www.butterfliesandmoths.org/" },
  { name: "Cornell Lab of Ornithology", url: "https://www.allaboutbirds.org/" },
  { name: "Cornell Lab", url: "https://www.allaboutbirds.org/" },
  { name: "Miller & Hammond 2003", url: "https://archive.org/details/CAT30915303" },
  { name: "Pacific Northwest Moths", url: "https://moths.pnwinsects.org/" },
  { name: "UC IPM", url: "https://ipm.ucanr.edu/" },
  { name: "James 2008", url: "https://images.peabody.yale.edu/lepsoc/jls/2000s/2008/2008-62-2-061.pdf" },
  { name: "Peterson 1993", url: "https://images.peabody.yale.edu/lepsoc/jls/1990s/1993/1993-47(1)8-Peterson.pdf" },
  { name: "Mass Audubon Butterfly Atlas", url: "https://www.massaudubon.org/nature-wildlife/insects-arachnids/butterfly-atlas" },
  { name: "Xerces Society", url: "https://www.xerces.org/" },
  { name: "Xerces", url: "https://www.xerces.org/" },
  { name: "NWF Native Plant Finder", url: "https://www.nwf.org/NativePlantFinder" },
  { name: "LBJ Wildflower Center", url: "https://www.wildflower.org/" },
  { name: "Wildflower Center", url: "https://www.wildflower.org/" },
  { name: "Audubon", url: "https://www.audubon.org/bird-guide" },
  { name: "UF/IFAS", url: "https://gardeningsolutions.ifas.ufl.edu/" },
  { name: "Florida Native Plant Society", url: "https://www.fnps.org/" },
  { name: "Florida Museum of Natural History", url: "https://www.floridamuseum.ufl.edu/" },
  { name: "USDA Silvics of North America", url: "https://research.fs.usda.gov/" },
  { name: "Silvics of North America", url: "https://research.fs.usda.gov/" },
  { name: "USDA PLANTS", url: "https://plants.usda.gov/" },
  { name: "Monarch Joint Venture", url: "https://monarchjointventure.org/" },
  { name: "USGS Native Bee Inventory", url: "https://www.usgs.gov/labs/native-bee-inventory-and-monitoring-lab" },
  { name: "Fowler & Droege", url: "https://jarrodfowler.com/specialist_bees.html" },
  { name: "IUCN Red List", url: "https://www.iucnredlist.org/" },
  { name: "Smithsonian", url: "https://naturalhistory.si.edu/" },
  { name: "USFWS", url: "https://www.fws.gov/" },
  { name: "WSU Extension", url: "https://extension.wsu.edu/" },
  // Authorities cited by the look-alike layer (`data/lookalikes.ts`): the
  // extension services, herbaria and weed boards that publish the "how to tell
  // these two apart" and "what this plant does here" pages we lean on.
  { name: "Penn State Extension", url: "https://extension.psu.edu/" },
  { name: "Ohio State Extension", url: "https://extension.osu.edu/" },
  { name: "Oregon State University", url: "https://landscapeplants.oregonstate.edu/" },
  { name: "Missouri Botanical Garden", url: "https://www.missouribotanicalgarden.org/plantfinder/plantfindersearch.aspx" },
  { name: "Morton Arboretum", url: "https://mortonarb.org/plant-and-protect/trees-and-plants/" },
  { name: "Burke Herbarium (University of Washington)", url: "https://burkeherbarium.org/imagecollection/" },
  { name: "Invasive Plant Atlas", url: "https://www.invasiveplantatlas.org/" },
  { name: "Washington State Noxious Weed Control Board", url: "https://www.nwcb.wa.gov/" },
  { name: "King County Noxious Weeds", url: "https://kingcounty.gov/" },
  { name: "Oregon Dept. of Agriculture", url: "https://www.oregon.gov/oda/programs/weeds/" },
  { name: "Washington Poison Center", url: "https://www.wapc.org/" },
  { name: "Maryland DNR", url: "https://dnr.maryland.gov/" },
  { name: "Florida Invasive Species Council", url: "https://floridainvasives.org/" },
  { name: "CABI Compendium", url: "https://www.cabidigitallibrary.org/product/qi" },
  { name: "Bugwood", url: "https://www.invasive.org/" },
  { name: "ASPCA Animal Poison Control", url: "https://www.aspca.org/pet-care/animal-poison-control" },
  // European authorities, cited by the France rows. The Gaytán matrix is the
  // source of every European host count, so it links to the paper itself.
  { name: "Gaytán et al. 2026 European matrix", url: "https://doi.org/10.1002/ece3.73004" },
  { name: "Tela Botanica", url: "https://www.tela-botanica.org/" },
  // Kew's seed database, run since 2023 by the Society for Ecological
  // Restoration with Kew at its own address. Older rows use the old name.
  { name: "Kew Seed Information Database", url: "https://ser-sid.org/" },
  { name: "Seed Information Database", url: "https://ser-sid.org/" },
  // The propagation sources most rows cite, linked under the shortest name
  // their citations share ("USFS Native Plant Network", "USDA Woody Plant
  // Seed Manual" both match).
  { name: "Native Plant Network", url: "https://npn.rngr.net/propagation/protocols" },
  { name: "Woody Plant Seed Manual", url: "https://rngr.net/publications/wpsm" },
  { name: "Royal Horticultural Society", url: "https://www.rhs.org.uk/" },
  { name: "New Zealand Plant Conservation Network", url: "https://www.nzpcn.org.nz/flora/species/" },
  { name: "California Native Plant Society", url: "https://www.cnps.org/" },
  { name: "INPN", url: "https://inpn.mnhn.fr/" },
  { name: "RHS Plants for Pollinators", url: "https://www.rhs.org.uk/wildlife/plants-for-pollinators" },
  { name: "Butterfly Conservation", url: "https://butterfly-conservation.org/" },
  { name: "Woodland Trust", url: "https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/" },
  { name: "Buglife", url: "https://www.buglife.org.uk/" },
  { name: "Plantlife", url: "https://www.plantlife.org.uk/" },
  { name: "RHS", url: "https://www.rhs.org.uk/" },
  // European authorities for the look-alike layer: France's invasive-species
  // resource centre, the plant-health organisation whose lists the EU acts on,
  // the national forestry office, and the Mediterranean conservatory.
  { name: "OFB Centre de ressources EEE", url: "https://especes-exotiques-envahissantes.fr/" },
  { name: "EPPO", url: "https://gd.eppo.int/" },
  { name: "ONF", url: "https://www.onf.fr/" },
  { name: "Conservatoire botanique national méditerranéen", url: "https://www.cbnmed.fr/" },
  // Authorities cited by the pavement-pioneer layer (`data/pioneers.ts`). Most
  // of its claims come from sources already listed above; these are the ones
  // whose speciality is exactly this question — what a plant does on raw,
  // disturbed or urban ground.
  //
  // The USFS Fire Effects Information System is the load-bearing one for North
  // America: its per-species write-ups cover post-disturbance colonisation in
  // detail nothing else matches. Calscape and Calflora answer it for
  // California, the Institute for Regional Conservation for South Florida.
  // "Sauvages de ma rue" is the MNHN's urban-pavement flora survey — the
  // literal subject of this layer, for France.
  { name: "USFS Fire Effects Information System", url: "https://www.fs.usda.gov/database/feis/" },
  { name: "Calscape (California Native Plant Society)", url: "https://calscape.org/" },
  { name: "Calflora", url: "https://www.calflora.org/" },
  { name: "UC Agriculture & Natural Resources", url: "https://ucanr.edu/" },
  { name: "Institute for Regional Conservation", url: "https://regionalconservation.org/" },
  { name: "Florida Wildflower Foundation", url: "https://www.flawildflowers.org/" },
  { name: "Rutgers NJAES", url: "https://njaes.rutgers.edu/" },
  { name: "Sauvages de ma rue (MNHN & Tela Botanica)", url: "https://sauvagesdemarue.mnhn.fr/" },
  { name: "National Biodiversity Data Centre", url: "https://biodiversityireland.ie/" },
  { name: "Michigan Flora", url: "https://michiganflora.net/" },
  { name: "Manaaki Whenua – Landcare Research", url: "https://www.landcareresearch.co.nz/" },
  { name: "Kew Plants of the World Online", url: "https://powo.science.kew.org/" },
  { name: "BSBI Plant Atlas", url: "https://plantatlas.brc.ac.uk/" },
  { name: "Info Flora", url: "https://www.infoflora.ch/" },
  // The interaction aggregator behind the ties found by
  // `app/scripts/wildlife-candidates.mjs`. Only GloBI itself is linked: each
  // tie's basis also names the *contributed dataset* the records came from
  // (trophiCH, EuPPollNet, HOSTS…), and those stay as prose, the same way the
  // European butterfly foodplant checklist already does — a reader who wants
  // the dataset searches the name, and we don't ship a wall of DOIs we could
  // not check from this build environment.
  { name: "Global Biotic Interactions", url: "https://www.globalbioticinteractions.org/" },
  { name: "GloBI", url: "https://www.globalbioticinteractions.org/" },
  // Where the occurrence counts in a plant's basis come from — "Occurrence
  // records in this region's box: 6,819 (GBIF)". A reader who wants to know
  // what a record is can go and look.
  { name: "Global Biodiversity Information Facility", url: "https://www.gbif.org/" },
  { name: "GBIF", url: "https://www.gbif.org/" },
];

const BAMONA_SPECIES = "https://www.butterfliesandmoths.org/species/";
const ALL_ABOUT_BIRDS = "https://www.allaboutbirds.org/guide/";

const capitalize = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/**
 * A deep link to the animal's own record, or null when there isn't a single one
 * (a group like "Jays, turkeys & woodpeckers", or two species in one entry).
 *
 *  - Butterflies & moths → BAMONA `/species/Genus-species`, from the binomial.
 *  - Single birds        → All About Birds `/guide/Common_Name`, from the name.
 */
/** The regions BAMONA and All About Birds speak for. */
const NORTH_AMERICA = new Set([
  "mid-atlantic", "north-michigan", "chicago", "st-lawrence", "pnw", "ca-central-coast",
  "ca-south-coast", "central-texas", "florida-central", "florida-south",
]);

export function speciesRecordUrl(w: Wildlife): SourceSite | null {
  const latin = w.latin?.trim();
  // BAMONA covers North America and All About Birds the birds of the
  // Americas, so link them only for an animal tied in a North American region:
  // a brimstone, a tūī or a Japanese emperor linked there would land on a page
  // that doesn't have it.
  const american = Object.entries(SUPPORT).some(
    ([region, plants]) => NORTH_AMERICA.has(region) && Object.values(plants).some((ls) => ls.some((l) => l.wildlifeId === w.id)),
  );
  if ((w.kind === "butterfly" || w.kind === "moth") && latin && !latin.includes(",") && american) {
    const parts = latin.split(/\s+/);
    // A clean two-word binomial only (skip anything with "spp." or extra terms).
    if (parts.length === 2 && /^[A-Z][a-z]+$/.test(parts[0]) && /^[a-z-]+$/.test(parts[1])) {
      return { name: "Butterflies and Moths of North America", url: BAMONA_SPECIES + parts.join("-") };
    }
    return null;
  }
  if (w.kind === "bird" && latin && !latin.includes(",") && american) {
    // All About Birds keys on the common name: words title-cased, spaces → "_",
    // hyphens kept (e.g. "Ruby-throated hummingbird" → "Ruby-throated_Hummingbird").
    const slug = w.common.split(/\s+/).map(capitalize).join("_");
    return { name: "Cornell Lab — All About Birds", url: ALL_ABOUT_BIRDS + slug };
  }
  return null;
}
