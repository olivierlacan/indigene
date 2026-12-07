import { describe, expect, it } from "vitest";
import { MIN_SEASON_RECORDS, inSeason, seasonRow, seasonRuns } from "./caterpillar-season";

const year = (counts: Record<number, number>): number[] =>
  Array.from({ length: 12 }, (_, i) => counts[i + 1] ?? 0);

describe("seasonRow", () => {
  it("refuses a count too thin to call a season", () => {
    expect(seasonRow(year({ 7: MIN_SEASON_RECORDS - 1 }), ["Papilio rutulus"], false)).toBeNull();
  });

  it("ships the months and the total once there are enough", () => {
    expect(seasonRow(year({ 6: 14, 7: 16 }), ["Papilio rutulus"], false)).toEqual({ months: year({ 6: 14, 7: 16 }), total: 30 });
  });

  it("names the species only for a group", () => {
    const row = seasonRow(year({ 5: 40 }), ["Ochlodes sylvanoides", "Cercyonis pegala"], true);
    expect(row?.species).toEqual(["Ochlodes sylvanoides", "Cercyonis pegala"]);
  });
});

describe("inSeason", () => {
  it("drops a straggler far below the busiest month", () => {
    const on = inSeason(year({ 6: 50, 7: 40, 11: 2 }));
    expect(on[5]).toBe(true);
    expect(on[6]).toBe(true);
    expect(on[10]).toBe(false);
  });

  it("lights nothing when nothing was seen", () => {
    expect(inSeason(year({})).some(Boolean)).toBe(false);
  });
});

describe("seasonRuns", () => {
  it("joins neighbouring months into one run", () => {
    expect(seasonRuns(year({ 5: 10, 6: 30, 7: 25, 8: 9 }))).toEqual([[4, 7]]);
  });

  it("keeps two broods apart", () => {
    expect(seasonRuns(year({ 4: 20, 5: 18, 9: 15 }))).toEqual([[3, 4], [8, 8]]);
  });

  it("wraps a winter season across the year end", () => {
    expect(seasonRuns(year({ 11: 10, 12: 12, 1: 9, 2: 8 }))).toEqual([[10, 1]]);
  });

  it("says the whole year once, not twelve times", () => {
    expect(seasonRuns(Array.from({ length: 12 }, () => 5))).toEqual([[0, 11]]);
  });
});
