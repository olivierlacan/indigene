// The rule for what a month count is allowed to say — shared by the script
// that asks iNaturalist (`caterpillars.mjs`) and the page that shows the answer
// (`lib/caterpillars.ts`), and tested in `lib/caterpillars.test.ts`.

/** Fewer larva sightings than this in a region's box is anecdote, not a
 *  season: two photographs in July do not mean "look in July". */
export const MIN_SEASON_RECORDS = 10;

/** A month counts as "in season" when it holds at least this share of the
 *  busiest month's sightings — enough to drop a lone November straggler. */
export const SEASON_SHARE = 0.2;

/**
 * What ships for one animal in one region, or null when the count is too thin
 * to print. `species` is kept only for a group, where the reader needs to know
 * which of its members the months describe.
 *
 * @param {number[]} months twelve counts, January first
 * @param {string[]} species binomials the counts came from, busiest first
 * @param {boolean} isGroup
 */
export function seasonRow(months, species, isGroup) {
  const total = months.reduce((a, b) => a + b, 0);
  if (total < MIN_SEASON_RECORDS) return null;
  return isGroup ? { months, total, species } : { months, total };
}

/**
 * The months worth looking in, as a twelve-long list of booleans.
 * @param {number[]} months
 */
export function inSeason(months) {
  const peak = Math.max(...months);
  return months.map((n) => peak > 0 && n >= peak * SEASON_SHARE);
}

/**
 * The season as runs of months, wrapping the year end: `[[4, 7]]` is May to
 * August, `[[10, 1]]` November to February. Months are 0-based.
 * @param {number[]} months
 * @returns {Array<[number, number]>}
 */
export function seasonRuns(months) {
  const on = inSeason(months);
  if (on.every(Boolean)) return [[0, 11]];
  const runs = [];
  for (let i = 0; i < 12; i++) {
    if (on[i] && !on[(i + 11) % 12]) {
      let end = i;
      while (on[(end + 1) % 12]) end = (end + 1) % 12;
      runs.push([i, end]);
    }
  }
  return runs;
}
