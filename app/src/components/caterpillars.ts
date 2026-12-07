// The caterpillar, where a gardener will meet it.
//
// Two places, one row of facts each:
//
//   - **A plant's page** — "Caterpillars to look for": every butterfly and moth
//     this plant raises, pictured as a caterpillar, with the opening sentence
//     of its description and the months it's out. A row is a link to the
//     animal's page, where the whole description is.
//   - **An animal's page** — "Its caterpillar": the photograph credited and
//     enlargeable, the description, and the year as twelve cells.
//
// The description is one paragraph, shown whole on the animal's page and by its
// opening sentence on the plant's (`lead()`), so there is one thing to write.
// The months are a count from iNaturalist and say so.
import { el } from "../ui";
import type { CaterpillarEntry } from "../lib/caterpillars";
import { seasonText } from "../lib/caterpillars";
import { inSeason, type CaterpillarSeason } from "../lib/caterpillar-season";
import { caterpillarText, lead } from "../lib/prose";
import { commonName, regionShort } from "../lib/names";
import { REGIONS } from "../lib/plants";
import { loadPhoto, budget } from "../lib/photo";
import { wildlifePhotoFor } from "../lib/hero-photo";
import { fmtNumber, monthName, t } from "../lib/i18n";
import { heroFigure } from "./hero-figure";
import { citation } from "./citation";
import { wildlifeSilhouette } from "./wildlife-thumb";
import { glyphKeyFor } from "./wildlife-glyphs";

/** The square a row opens with: the picked caterpillar, or the kind glyph. */
function thumb(entry: CaterpillarEntry): HTMLElement {
  const w = entry.wildlife;
  const box = el("span", { class: "wildlife-photo", "aria-hidden": "true" }, [
    el("span", { class: "wildlife-photo-icon" }, [wildlifeSilhouette(glyphKeyFor(w.kind, w.inat?.iconic), 34)]),
  ]);
  if (!entry.photo || budget() === "essential") return box;
  const img = el("img", { class: "photo-fade", alt: "", width: 144, height: 144 });
  box.append(img);
  loadPhoto(img, entry.photo.mediumUrl, 52, false);
  return box;
}

/** "May to August", or nothing when the count was
 *  too thin to print. */
function seasonLine(season: CaterpillarSeason | undefined): HTMLElement | null {
  if (!season) return null;
  return el("span", { class: "caterpillar-when" }, seasonText(season));
}

/**
 * The rows for a plant's page — or null when the plant raises no caterpillar
 * in a region that has been asked about them.
 */
export function caterpillarList(entries: CaterpillarEntry[]): HTMLElement | null {
  if (!entries.length) return null;
  return el("div", { class: "caterpillar-list" }, entries.map((entry) => {
    const name = commonName(entry.wildlife);
    return el("a", { class: "caterpillar-row", href: `#/wildlife/${entry.wildlife.id}` }, [
      thumb(entry),
      el("span", { class: "caterpillar-row-text" }, [
        el("span", { class: "caterpillar-row-name" }, name),
        el("span", { class: "caterpillar-row-look" }, lead(caterpillarText(entry.wildlife))),
        seasonLine(entry.season),
      ]),
      el("span", { class: "caterpillar-row-go", "aria-hidden": "true" }, "›"),
    ]);
  }));
}

/** The year as twelve cells, the months worth looking in lit and this month
 *  ringed. Decorative: the line under it says the same thing in words. */
function monthStrip(season: CaterpillarSeason): HTMLElement {
  const on = inSeason(season.months);
  const now = new Date().getMonth();
  return el("ol", { class: "season-strip month-strip", "aria-hidden": "true" },
    on.map((lit, i) =>
      el("li", { class: `season-cell${lit ? " is-on" : ""}${i === now ? " is-now" : ""}` },
        monthName(i + 1, "short").slice(0, 1).toUpperCase())));
}

/** The card on an animal's page. */
export function caterpillarSection(entry: CaterpillarEntry): HTMLElement {
  const w = entry.wildlife;
  const region = REGIONS.find((r) => r.meta.id === entry.regionId);
  const where = region ? regionShort(region.meta) : entry.regionId;
  // iNaturalist's own picture of a species is sometimes its caterpillar, and
  // then the page already opens with this photograph: once is enough.
  const photo = entry.photo && wildlifePhotoFor(w.id, entry.regionId)?.photoId !== entry.photo.photoId ? entry.photo : undefined;
  const pictured = entry.photo?.taxonName && entry.photo.taxonName !== w.latin ? entry.photo.taxonName : null;
  return el("section", { class: "card caterpillar-card", id: "caterpillar", style: "margin-top:1rem" }, [
    el("h3", { style: "margin:0 0 0.5rem" }, [el("span", { "aria-hidden": "true" }, "🐛 "), t("caterpillar.title")]),
    el("div", { class: "caterpillar-body" }, [
      photo ? heroFigure(photo, t("caterpillar.photoName", { animal: commonName(w) }), photo.taxonName ?? w.latin ?? commonName(w)) : null,
      el("div", {}, [
        el("p", { style: "margin:0" }, caterpillarText(w)),
        pictured ? el("p", { class: "caterpillar-pictured" }, [t("caterpillar.pictured"), el("i", {}, pictured)]) : null,
      ]),
    ]),
    ...(entry.season
      ? [
          monthStrip(entry.season),
          el("p", { class: "caterpillar-count" }, [
            t("caterpillar.seenIn", { months: seasonText(entry.season), region: where }),
            " ",
            t("caterpillar.count", { n: fmtNumber(entry.season.total) }),
          ]),
        ]
      : []),
    el("p", { class: "support-row-source", style: "margin:0.5rem 0 0" }, [
      el("span", { "aria-hidden": "true" }, "🔎 "),
      el("span", { class: "sr-only" }, t("card.source")),
      ...citation(entry.basis),
    ]),
  ]);
}
