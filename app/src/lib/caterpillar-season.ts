// What a month count is allowed to say.
//
// iNaturalist is asked how many caterpillars of a species were photographed in
// a region's box, month by month (`scripts/caterpillars.mjs`). That is a count
// of photographs, and two rules keep the page from reading more into it than
// is there. The script that asks and the page that shows share them from here.

/** Fewer caterpillar sightings than this in a region is anecdote, not a
 *  season. The life-stage tag is an observer's, and some are wrong: of the
 *  sixteen "larva" sightings of the Northwest's grass skippers, the ones
 *  looked at were adults on flowers, all in July. At thirty the mistakes stop
 *  deciding the answer. */
export const MIN_SEASON_RECORDS = 30;

/** A month is "in season" when it holds at least this share of the busiest
 *  month's sightings — enough to drop a lone November straggler. */
export const SEASON_SHARE = 0.2;

/** What ships for one animal in one region. */
export interface CaterpillarSeason {
  /** Twelve counts, January first. */
  months: number[];
  total: number;
  /** A group only: the species the counts came from, busiest first. */
  species?: string[];
}

/** The row to ship, or null when the count is too thin to print. */
export function seasonRow(months: number[], species: string[], isGroup: boolean): CaterpillarSeason | null {
  const total = months.reduce((a, b) => a + b, 0);
  if (total < MIN_SEASON_RECORDS) return null;
  return isGroup ? { months, total, species } : { months, total };
}

/** The months worth looking in, January first. */
export function inSeason(months: number[]): boolean[] {
  const peak = Math.max(...months);
  return months.map((n) => peak > 0 && n >= peak * SEASON_SHARE);
}

/**
 * The season as runs of 0-based months, wrapping the year end: `[[4, 7]]` is
 * May to August, `[[10, 1]]` November to February.
 */
export function seasonRuns(months: number[]): Array<[number, number]> {
  const on = inSeason(months);
  if (on.every(Boolean)) return [[0, 11]];
  const runs: Array<[number, number]> = [];
  for (let i = 0; i < 12; i++) {
    if (on[i] && !on[(i + 11) % 12]) {
      let end = i;
      while (on[(end + 1) % 12]) end = (end + 1) % 12;
      runs.push([i, end]);
    }
  }
  return runs;
}
