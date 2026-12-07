// The caterpillar a gardener actually meets on the plant.
//
// The wildlife layer names the butterfly; the leaf has its young on it, and
// they look nothing alike. For a region that has been through `npm run
// caterpillars`, this joins three things per animal: the paragraph that says
// what the caterpillar looks like (`data/caterpillars.ts`), the photograph a
// person picked of one (`data/caterpillar-photos.json`), and the months
// iNaturalist's observers have photographed it there
// (`data/caterpillar-seasons.json`).
//
// **A region is in or out as a whole.** A plant page that showed caterpillars
// for two of its five butterflies would read as "the other three don't have
// any". So nothing shows until the region has been harvested, and then every
// host tie on the page gets a row — with the kind glyph where no photograph
// was picked, and no months where the count was too thin to print.
import SEASONS from "../data/caterpillar-seasons.json";
import PHOTOS from "../data/caterpillar-photos.json";
import { CATERPILLARS } from "../data/caterpillars";
import type { Wildlife } from "../types";
import type { HeroPhoto, PickTable } from "./hero-photo";
import type { CaterpillarSeason } from "./caterpillar-season";
import { seasonRuns } from "./caterpillar-season";
import { wildlifeForPlant, type TieScope } from "./wildlife";
import { monthName, t } from "./i18n";

interface SeasonFile {
  regions: Record<string, { checked: string; animals: Record<string, CaterpillarSeason> }>;
}
const seasons = (SEASONS as SeasonFile).regions;
const photos = PHOTOS as PickTable;

export interface CaterpillarEntry {
  wildlife: Wildlife;
  /** The region the photograph and the months are from. */
  regionId: string;
  /** Where the description comes from — shown, like every other basis. */
  basis: string;
  photo?: HeroPhoto;
  season?: CaterpillarSeason;
}

/** True once a region's caterpillars have been asked after. */
export function regionHasCaterpillars(regionId: string): boolean {
  return regionId in seasons;
}

/** The caterpillar of one animal, in the first of `regionIds` that has it. */
export function caterpillarOf(w: Wildlife, regionIds: string[]): CaterpillarEntry | null {
  const described = CATERPILLARS[w.id];
  const regionId = regionIds.find(regionHasCaterpillars);
  if (!described || !regionId) return null;
  return {
    wildlife: w,
    regionId,
    basis: described.basis,
    photo: photos[w.id]?.[regionId],
    season: seasons[regionId].animals[w.id],
  };
}

/** The caterpillars a plant raises, once each, in the order its ties list them. */
export function caterpillarsForPlant(scopes: TieScope[]): CaterpillarEntry[] {
  const out = new Map<string, CaterpillarEntry>();
  for (const { regionId, plantId } of scopes) {
    for (const { wildlife, link } of wildlifeForPlant(regionId, plantId)) {
      if (link.support !== "host" || out.has(wildlife.id)) continue;
      const entry = caterpillarOf(wildlife, [regionId]);
      if (entry) out.set(wildlife.id, entry);
    }
  }
  return [...out.values()];
}

/** "May to August", or "April to June, September" — the months worth looking in. */
export function seasonText(season: CaterpillarSeason): string {
  return seasonRuns(season.months)
    .map(([from, to]) =>
      from === to
        ? monthName(from + 1)
        : from === 0 && to === 11
          ? t("caterpillar.allYear")
          : t("caterpillar.monthRange", { from: monthName(from + 1), to: monthName(to + 1) }))
    .join(", ");
}
