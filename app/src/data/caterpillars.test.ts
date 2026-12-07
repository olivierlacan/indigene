import { describe, expect, it } from "vitest";
import { CATERPILLARS } from "./caterpillars";
import { SUPPORT, WILDLIFE } from "./wildlife";
import PHOTOS from "./caterpillar-photos.json";
import SEASONS from "./caterpillar-seasons.json";
import { MIN_SEASON_RECORDS } from "../lib/caterpillar-season";
import { lead } from "../lib/prose";

const animals = new Set(WILDLIFE.map((w) => w.id));
const hostsIn = (regionId: string): Set<string> =>
  new Set(Object.values(SUPPORT[regionId] ?? {}).flat().filter((l) => l.support === "host").map((l) => l.wildlifeId));
const regions = Object.entries(SEASONS.regions) as Array<[string, { animals: Record<string, { months: number[]; total: number }> }]>;

/** Host animals deliberately without a row, and why. A new gap fails until it
 *  is either written or listed here. */
const LEFT_OUT: Record<string, Record<string, string>> = {
  pnw: {
    "hummingbird-clearwing": "Hemaris thysbe is rare west of the Cascades; the regional clearwing is H. thetis, which the catalog does not have yet.",
  },
};

describe("caterpillar descriptions", () => {
  it("describe only animals in the catalog, each with a source", () => {
    for (const [id, row] of Object.entries(CATERPILLARS)) {
      expect(animals.has(id), id).toBe(true);
      expect(row.basis.trim().length, `${id} basis`).toBeGreaterThan(3);
    }
  });

  it("open with a sentence short enough for a plant page's row", () => {
    for (const [id, row] of Object.entries(CATERPILLARS)) {
      expect(lead(row.text).split(/\s+/).length, id).toBeLessThanOrEqual(34);
    }
  });

  it("cover every caterpillar host of a harvested region, bar the ones left out on record", () => {
    for (const [regionId] of regions) {
      const missing = [...hostsIn(regionId)].filter((id) => !CATERPILLARS[id]).sort();
      expect(missing, regionId).toEqual(Object.keys(LEFT_OUT[regionId] ?? {}).sort());
    }
  });
});

describe("caterpillar seasons and photographs", () => {
  it("ship a season only for a host animal with enough sightings", () => {
    for (const [regionId, region] of regions) {
      const hosts = hostsIn(regionId);
      for (const [id, season] of Object.entries(region.animals)) {
        expect(hosts.has(id), `${regionId} ${id}`).toBe(true);
        expect(season.months).toHaveLength(12);
        expect(season.months.reduce((a, b) => a + b, 0)).toBe(season.total);
        expect(season.total).toBeGreaterThanOrEqual(MIN_SEASON_RECORDS);
      }
    }
  });

  it("show a photograph only where it is described, credited and licensed", () => {
    for (const [id, byRegion] of Object.entries(PHOTOS as Record<string, Record<string, { license: string; observer: string | null; observationId: number }>>)) {
      expect(CATERPILLARS[id], id).toBeDefined();
      for (const [regionId, photo] of Object.entries(byRegion)) {
        expect(hostsIn(regionId).has(id), `${regionId} ${id}`).toBe(true);
        expect(photo.license, id).toMatch(/^cc(0|-by)/);
        expect(photo.observer, id).toBeTruthy();
        expect(photo.observationId, id).toBeGreaterThan(0);
      }
    }
  });
});
