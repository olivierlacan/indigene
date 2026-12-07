// Browse-by-wildlife: the food-web read on the catalog. The rest of the app
// starts from a plant or a spot; this starts from the animal you're hoping to
// bring in — "show me the natives that raise monarchs / feed hummingbirds /
// bring back the atala" — and lists the plants that support it, region by
// region, saying honestly how each one helps (raises its young vs. feeds it).
//
// The index narrows two ways, and they compose — a group is *what*, a region is
// *where*, and either can be fixed without giving up the other:
//   #/wildlife                     → everything, grouped into butterflies /
//                                    moths / bees / birds / mammals.
//   #/wildlife/<group>             → one group ("…/butterflies") — the
//                                    shareable answer to "just show me the moths".
//   #/wildlife/in/<region>         → only what one region's native plants support.
//   #/wildlife/in/<region>/<group> → both at once.
//   #/wildlife/<id>                → one animal: what it is, then the plants that
//                                    support it by region, each linking to its
//                                    profile. An animal's id always wins the route.
//
// Every index shape carries the same type-to-narrow filter the region rosters
// have, underlining what you typed exactly as the search page does, and the
// same Sort / Group / Filter panel (`lib/wildlife-view.ts`), its choices in the
// query string: `#/wildlife/in/pnw?sort=plants&only=sole`.
import { el, clear } from "../ui";
import { navigate } from "../state";
import { REGIONS } from "../lib/plants";
import type { RegionDef } from "../lib/plants";
import {
  KIND_ORDER,
  KIND_SLUGS,
  getWildlife,
  plantsForWildlife,
  relianceOf,
  wildlifeIndex,
  wildlifeCountsByRegion,
  mappedWildlifeCount,
  wildlifeKindRoute,
} from "../lib/wildlife";
import type { PlantSupport, WildlifeIndexRow } from "../lib/wildlife";
import { filterField, highlight, norm } from "../components/filter-field";
import type { FilterRow, FilterSection } from "../components/filter-field";
import type { WildlifeKind } from "../types";
import { relianceLabel, supportLabel, wildlifeKindLabel, DATA_SOURCES_URL } from "../lib/plain";
import { speciesRecordUrl } from "../data/sources";
import { citation } from "../components/citation";
import { termTag, openTermDialog } from "../components/term-dialog";
import { supportIcon, relianceIcon } from "../components/support-icon";
import { plantThumb } from "../components/plant-thumb";
import { sectionHeading, sectionTitle } from "../components/section-link";
import { keystoneIcon } from "../components/keystone-icon";
import { caterpillarSection } from "../components/caterpillars";
import { caterpillarOf } from "../lib/caterpillars";
import { wildlifeNearbySection } from "../components/wildlife-nearby";
import { wildlifeThumb, wildlifeHero, wildlifeIcon, wildlifeSilhouette } from "../components/wildlife-thumb";
import { conservationFooter, conservationNote } from "../components/conservation-note";
import { AT_RISK, atRiskFirst, threatLevel } from "../lib/conservation";
import { faunaEvidenceLines } from "../components/native-evidence";
import { glyphKeyFor } from "../components/wildlife-glyphs";
import { cardStats } from "../components/card-stats";
import { regionLinks } from "../components/region-list";
import { statTiles } from "../components/stat-card";
import type { Stat } from "../components/stat-card";
import type { Wildlife } from "../types";
import { t, tn, fmtNumber, fmtList, getLang } from "../lib/i18n";
import { commonName, nameLines, regionName, regionShort } from "../lib/names";
import { wildlifeBlurb, wildlifeLead, supportNote, wildlifeUntranslated } from "../lib/prose";
import { reportUntranslated } from "../components/wip-banner";
import { viewPanel } from "../components/roster-controls";
import type { PanelRow, Toggle } from "../components/roster-controls";
import { addressParam } from "../lib/routes";
import { sortWildlife, wildlifeQuery, wildlifeView } from "../lib/wildlife-view";
import type { WildlifeView } from "../lib/wildlife-view";

// Shared honesty note: this is the notable, mapped wildlife — never a claim to
// be the whole food web. Shown on both the index and every animal's page. A
// function, not a constant: a constant would be frozen in whatever language
// was active when this module first loaded.
const coverageNote = (): string => t("wildlife.coverageNote");

/**
 * Past how many plants an animal's page grows tools for its list — the tally
 * tiles above it and the type-to-narrow field on top of it. Roughly a phone
 * screenful of cards: below that the list answers both for itself, and the
 * median animal here supports three plants.
 */
const LONG_LIST = 6;

// …rendered as what it is: a footnote, not a paragraph. It used to run five
// lines above the buttons in body type, which reads as something the page
// wants you to stop and read; the two sentences that actually qualify what's
// on the page now sit in small type with the sources link on the end of them,
// where a reader looks when they want to check us. The part about an animal's
// real range outgrowing our regions moved into the 📍 pills' own dialog — the
// place somebody asks that question.
const coverageLine = (): HTMLElement =>
  el("p", { class: "confidence wildlife-coverage" }, [
    el("span", { "aria-hidden": "true" }, "🔎 "),
    coverageNote(),
    " ",
    el("a", { href: DATA_SOURCES_URL, target: "_blank", rel: "noopener" }, t("wildlife.allSources")),
  ]);

/** The route prefix that makes `#/wildlife/…` an index filtered to a region
 *  rather than one animal's page — "in" reads as the sentence does ("wildlife
 *  in the Pacific Northwest") and can never collide with a creature id. It
 *  stays English in every language: a URL is an address, not copy. */
const REGION_PREFIX = "in/";

/** What a `#/wildlife/in/…` route asks for: a region, and optionally a group
 *  within it. Null when the param isn't a region route at all. */
export interface WildlifeRegionRoute {
  regionId: string;
  /** The slug as typed — resolved to a kind (or rejected) by the renderer. */
  groupSlug?: string;
}

export function wildlifeRegionParam(param?: string): WildlifeRegionRoute | null {
  if (!param?.startsWith(REGION_PREFIX)) return null;
  const [regionId, groupSlug] = param.slice(REGION_PREFIX.length).split("/");
  return regionId ? { regionId, groupSlug } : null;
}

/** The address of an index: region and group are independent, and either can
 *  be absent. This is the one place that knows the URL shape. */
function indexHref(regionId: string | null, kind: WildlifeKind | null, view?: WildlifeView): string {
  const group = kind ? KIND_SLUGS[kind] : "";
  const query = view ? wildlifeQuery(view) : "";
  if (!regionId) return `${group ? `#/wildlife/${group}` : "#/wildlife"}${query}`;
  return `#/wildlife/${REGION_PREFIX}${regionId}${group ? `/${group}` : ""}${query}`;
}

/** The index's view, read off the address: either side of the `#`, the way the
 *  region roster reads its own. */
function viewFromUrl(): WildlifeView {
  return wildlifeView(new URLSearchParams(
    ["sort", "group", "only"].flatMap((k) => {
      const v = addressParam(k, location.hash, location.search);
      return v === null ? [] : [[k, v]];
    })
  ));
}

/** Which slice of the catalog an index page is showing. Both are optional and
 *  they compose: all of it, one group, one region, or one group in one region. */
export interface IndexView {
  kind?: WildlifeKind;
  region?: RegionDef;
}

// ---- #/wildlife, #/wildlife/<group>, #/wildlife/in/<region>[/<group>] ----
// One renderer for all of them. They differ in the heading and which cards are
// on the page; the two filters, the chips and the coverage note are the same
// page furniture throughout.
export function renderWildlifeIndex(main: HTMLElement, view: IndexView = {}): void {
  clear(main);
  const { kind, region } = view;

  // Scoped to the region first: a card's plant count has to mean "plants on
  // *this* region's list", and the group counts on the chips have to match the
  // cards under them.
  const all = wildlifeIndex(region?.meta.id);
  const rows = kind ? all.filter((r) => r.wildlife.kind === kind) : all;
  const label = kind ? wildlifeKindLabel(kind) : null;
  const panel = viewFromUrl();
  const soleCount = rows.filter((r) => r.sole).length;
  // How threatened each animal is on this page: its global rank, and its
  // state's rank when the page is one region's.
  const threat = (r: WildlifeIndexRow): number => threatLevel(r.wildlife.id, region?.meta.id);
  const atRiskCount = rows.filter((r) => threat(r) >= AT_RISK).length;
  const sorted = sortWildlife(
    panel.sole ? rows.filter((r) => r.sole) : rows,
    panel.sort, (r) => nameLines(r.wildlife).title, getLang(),
  );
  // Filtered to the animals at risk, the most threatened come first.
  const shown = panel.atRisk ? atRiskFirst(sorted, threat) : sorted;
  const here = (k: WildlifeKind | null, to: WildlifeView = panel): string => indexHref(region?.meta.id ?? null, k, to);

  document.title = label
    ? region
      ? t("wildlife.groupInRegionDocTitle", { group: label.title, region: regionName(region.meta) })
      : t("wildlife.groupDocTitle", { group: label.title })
    : region
      ? t("wildlife.regionDocTitle", { region: regionName(region.meta) })
      : t("wildlife.indexDocTitle");

  // The animals' own writing hasn't been translated yet (see lib/prose): report
  // it, and main.ts banners it at the top rather than letting the page mix two
  // languages in silence.
  if (wildlifeUntranslated(rows.map((r) => r.wildlife))) reportUntranslated(t("wip.wildlife"));

  // The line above the heading says what you've already narrowed to, and is the
  // way back out of it: the region page for a region, the whole catalog for a
  // group.
  if (region) {
    main.append(
      el("p", { class: "region-tag", style: "margin:0 0 0.3rem;font-size:0.9rem;color:var(--ink-soft)" }, [
        "📍 ",
        el("a", { href: `#/regions/${region.meta.id}` }, regionName(region.meta)),
      ]),
    );
  } else if (label) {
    main.append(
      el("p", { class: "region-tag", style: "margin:0 0 0.3rem;font-size:0.9rem;color:var(--ink-soft)" }, [
        el("a", { href: "#/wildlife" }, t("wildlife.allWildlife")),
      ]),
    );
  }

  if (label) {
    main.append(
      el("h2", { class: "step-title" }, [
        kind ? wildlifeIcon(kind, 26) : null,
        kind ? " " : null,
        label.title,
      ]),
      el("p", { class: "step-lede" },
        region
          ? t("wildlife.groupInRegionLede", {
              n: fmtNumber(rows.length),
              region: regionShort(region.meta),
              blurb: label.blurb,
            })
          : t("wildlife.groupLede", { n: fmtNumber(rows.length), blurb: label.blurb })),
    );
  } else {
    main.append(
      el("h2", { class: "step-title" }, t("wildlife.indexTitle")),
      el("p", { class: "step-lede" },
        region
          ? t("wildlife.indexLedeRegion", { region: regionShort(region.meta) })
          : t("wildlife.indexLede")),
    );
  }

  const filterRows: FilterRow[] = [];
  const sections: FilterSection[] = [];
  const groups: HTMLElement[] = [];

  // What the order means, said once above the list.
  if (panel.sort === "plants") groups.push(el("p", { class: "obs-section-lede" }, t("wildlife.sortPlantsLede")));
  if (panel.atRisk) groups.push(el("p", { class: "obs-section-lede" }, t("wildlife.atRiskLede")));
  if (kind || !panel.grouped) {
    const cards = shown.map((r) => wildlifeCard(r, region ?? null));
    filterRows.push(...cards);
    // One column on a phone, columns on anything wider — the creature cards
    // are self-contained, so a laptop should show a group at a glance rather
    // than one card per screenful.
    groups.push(
      cards.length
        ? el("div", { class: "card-grid" }, cards.map((c) => c.node))
        : el("p", { class: "note warn" },
            t("wildlife.emptyGroup", { group: label?.title.toLowerCase() ?? "" })),
    );
  } else {
    for (const k of KIND_ORDER) {
      const inKind = shown.filter((r) => r.wildlife.kind === k);
      if (!inKind.length) continue;
      const kindLabel = wildlifeKindLabel(k);
      const cards = inKind.map((r) => wildlifeCard(r, region ?? null));
      const node = el("section", {}, [
        sectionHeading(
          here(k),
          wildlifeIcon(k, 24),
          kindLabel.title,
          fmtNumber(inKind.length)
        ),
        el("p", { style: "margin:0 0 0.6rem;font-size:0.9rem;color:var(--ink-soft)" }, kindLabel.blurb),
        el("div", { class: "card-grid" }, cards.map((c) => c.node)),
      ]);
      filterRows.push(...cards);
      sections.push({ node, rows: cards });
      groups.push(node);
    }
  }

  main.append(
    // Where, then by name, then what: the region picker cuts the widest, so it
    // reads first and the chips below it already show that region's counts.
    // "Every region" has to count what leaving the region behind would show —
    // the whole catalog, or the whole of this group — not what's on screen now.
    regionFilter(view, kind ? wildlifeIndex().filter((r) => r.wildlife.kind === kind).length : mappedWildlifeCount(), panel),
    // A filter over a single card is furniture, not help.
    ...(filterRows.length > 1 ? [filterField(filterRows, sections, {
      label: t("wildlife.filterAria"),
      placeholder: t("wildlife.filterPlaceholder"),
      count: (shown, total, q) =>
        tn("wildlife.filterCount", shown, { shown: fmtNumber(shown), total: fmtNumber(total), q }),
      // On a group's page the obvious next move is the rest of the catalog; on
      // the whole catalog it's the plants — a name that isn't an animal we've
      // mapped is quite often a plant.
      fallback: (q) =>
        label
          ? [
              t("wildlife.filterNoneGroup", { group: label.title.toLowerCase(), q }),
              el("a", { href: here(null) }, t("wildlife.filterSeeAll")),
              t("wildlife.filterNoneRest"),
            ]
          : [
              t("wildlife.filterNoneIndex", { q }),
              el("a", { href: `#/plants?q=${encodeURIComponent(q)}` }, t("wildlife.filterSearchPlants")),
              t("wildlife.filterNoneRest"),
            ],
    })] : []),
    indexPanel(panel, (to) => here(kind ?? null, to), soleCount, atRiskCount, !kind),
    // The animal types, once the reader has asked to see the list by type —
    // or is on one type's page, where they're the way to the others.
    ...(kind || panel.grouped ? [kindChips(all, kind ?? null, region ?? null, panel)] : []),
    ...groups,
    coverageLine(),
    el("div", { class: "btn-row", style: "margin-top:1rem" }, [
      kind || region
        ? el("a", { class: "btn btn-secondary", href: "#/wildlife" }, t("wildlife.allWildlife"))
        : el("button", { class: "btn btn-secondary", onClick: () => navigate("plants") }, t("wildlife.browsePlants")),
      el("button", { class: "btn btn-primary", onClick: () => navigate("location") }, t("wildlife.startFromSpot")),
    ]),
  );
}

/** Chip nav across the wildlife groups; `current` marks the active one. The
 *  region travels with them — narrowing by group inside a region keeps the
 *  region, and the counts are that region's. */
function kindChips(
  rows: WildlifeIndexRow[],
  current: WildlifeKind | null,
  region: RegionDef | null,
  panel: WildlifeView
): HTMLElement {
  const chips: HTMLElement[] = [];
  if (current) {
    chips.push(el("a", { class: "btn btn-secondary", style: chipStyle, href: indexHref(region?.meta.id ?? null, null, panel) },
      t("wildlife.allChip", { n: fmtNumber(rows.length) })));
  }
  for (const k of KIND_ORDER) {
    const count = rows.filter((r) => r.wildlife.kind === k).length;
    if (!count) continue;
    const label = wildlifeKindLabel(k);
    chips.push(el("a", {
      class: "btn btn-secondary",
      style: chipStyle,
      href: indexHref(region?.meta.id ?? null, k, panel),
      "aria-current": k === current ? "page" : undefined,
    }, [
      wildlifeIcon(k),
      ` ${label.title} (${fmtNumber(count)})`,
    ]));
  }
  return el("nav", { "aria-label": t("wildlife.groupsNav"), style: "display:flex;flex-wrap:wrap;gap:0.4rem;margin:0.6rem 0 0.8rem" }, chips);
}

/**
 * The region filter. A picker rather than a row of chips: nine regions as
 * tappable chips is six rows of controls before the first creature on a phone,
 * and the list only grows as Indigene adds regions — where five groups fit a
 * chip row exactly. Changing it navigates, so a filtered list is still a
 * shareable URL with a working Back button, and it keeps whichever group
 * you're in: "the butterflies" and "the Pacific Northwest" are different
 * questions and neither should cancel the other.
 */
function regionFilter(view: IndexView, totalHere: number, panel?: WildlifeView): HTMLElement {
  const counts = regionCounts(view.kind ?? null);
  const select = el("select", { id: "wildlife-region" }, [
    el("option", { value: "", selected: !view.region }, t("wildlife.regionFilterAll", { n: fmtNumber(totalHere) })),
    // A region with nothing mapped in this group is left out: an option
    // leading to an empty list is a dead end, not a filter.
    ...REGIONS.filter((r) => counts.get(r.meta.id)).map((r) =>
      el(
        "option",
        { value: r.meta.id, selected: r.meta.id === view.region?.meta.id },
        `${regionShort(r.meta)} (${fmtNumber(counts.get(r.meta.id) ?? 0)})`
      )
    ),
  ]) as HTMLSelectElement;
  select.addEventListener("change", () => {
    location.hash = indexHref(select.value || null, view.kind ?? null, panel);
  });
  return el("div", { class: "field field-inline" }, [
    el("label", { for: "wildlife-region" }, t("wildlife.regionFilterLabel")),
    select,
  ]);
}

/**
 * The index's Sort / Group / Filter panel. Group is left off one type's page,
 * where there is nothing to group, and Filter wherever no animal here has a
 * plant that is its only option.
 */
function indexPanel(
  view: WildlifeView, href: (to: WildlifeView) => string, sole: number, atRisk: number, groupable: boolean,
): HTMLElement {
  const rows: PanelRow<WildlifeView>[] = [
    { label: t("region.sortLabel"), segments: [
      { to: { ...view, sort: "name" }, on: view.sort === "name", label: [t("region.sortName")] },
      { to: { ...view, sort: "plants" }, on: view.sort === "plants", label: ["🌱 ", t("wildlife.sortPlants")] },
    ] },
  ];
  if (groupable) {
    rows.push({ label: t("region.groupLabel"), segments: [
      { to: { ...view, grouped: false }, on: !view.grouped, label: [t("region.groupNone")] },
      { to: { ...view, grouped: true }, on: view.grouped, label: [t("wildlife.groupByKind")] },
    ] });
  }
  // Each filter only where it would keep something, or where it's already on
  // and has to be switchable off.
  const filters: Toggle<WildlifeView>[] = [];
  if (sole || view.sole) {
    filters.push({
      to: { ...view, sole: !view.sole },
      on: view.sole,
      label: t("wildlife.soleOnly", { n: fmtNumber(sole) }),
    });
  }
  if (atRisk || view.atRisk) {
    filters.push({
      to: { ...view, atRisk: !view.atRisk },
      on: view.atRisk,
      label: t("filter.atRisk", { n: fmtNumber(atRisk) }),
    });
  }
  if (filters.length) rows.push({ label: t("region.filterLabel"), switches: filters });
  return viewPanel(rows, href);
}

/** How many animals each region has *in this group* — so the number on an
 *  option matches the page that option leads to. */
function regionCounts(kind: WildlifeKind | null): Map<string, number> {
  if (!kind) return wildlifeCountsByRegion();
  const counts = new Map<string, number>();
  for (const row of wildlifeIndex()) {
    if (row.wildlife.kind !== kind) continue;
    for (const id of row.regionIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

// `gap:0.3rem` overrides .btn's roomy 0.5rem so a chip's icon hugs its label.
const chipStyle = "flex:0 1 auto;min-height:2.4rem;padding:0.4rem 0.6rem;font-size:0.9rem;text-decoration:none;gap:0.3rem";

// A creature's card on the index. The blurbs are different lengths, so the
// reach figures are pinned to the bottom of the card (`.card-stats`) rather
// than left to flow after the text — in a grid that means every card's numbers
// sit on the same line, and the eye reads down a column instead of hunting.
// `mark` re-draws the names with the filter query underlined, the way a search
// result does.
function wildlifeCard(row: WildlifeIndexRow, region: RegionDef | null): FilterRow {
  const { wildlife: w, plantCount } = row;
  const names = nameLines(w);
  const regions = row.regionIds
    .map((id) => REGIONS.find((r) => r.meta.id === id))
    .filter((r): r is RegionDef => r !== undefined);
  const title = el("span", {});
  const sub = names.sub
    ? el("span", { class: "plant-latin", style: "font-weight:400;font-size:0.82rem" })
    : null;
  const node = el("article", { class: "card wildlife-card" }, [
    // The drawn kind glyph, with the animal's chosen photograph fading in over
    // it where one has been picked — the same arrangement the plant lists use,
    // and for the same reason: the row is never empty and never jumps.
    wildlifeThumb(w.id, glyphKeyFor(w.kind, w.inat?.iconic), {
      px: 56,
      regionId: region?.meta.id,
      attrs: { class: "wildlife-photo wildlife-card-icon" },
    }),
    el("div", { class: "wildlife-card-text" }, [
      el("h4", { class: "wildlife-card-name" }, [
        el("a", { href: `#/wildlife/${w.id}` }, [title]),
        sub,
      ]),
      el("p", { class: "wildlife-card-blurb" }, wildlifeLead(w)),
      cardStats([
        {
          icon: "🌱",
          value: fmtNumber(plantCount),
          label: region
            ? tn("wildlife.supportedByInRegion", plantCount, {
                n: fmtNumber(plantCount),
                region: regionName(region.meta),
                animal: names.title,
              })
            : tn("wildlife.supportedBy", plantCount, { n: fmtNumber(plantCount), animal: names.title }),
        },
        // The reach across regions, and only when there's a spread worth
        // reporting. This is what used to be a "🌿 native" tag: true of every
        // animal here, and so worth nothing on any of them. One region is the
        // same non-fact, so it shows nothing; two or more is news, and the
        // figure opens the list of them, each a link.
        //
        // A pin, not a leaf: 📍 is this app's mark for a *place* (a region
        // heading, a region card, the tag above a filtered list), and 🌿 is
        // its mark for nativeness — which is exactly the claim this figure
        // stopped making.
        regions.length > 1
          ? {
              icon: "📍",
              value: fmtNumber(regions.length),
              label: t("wildlife.inRegions", {
                n: fmtNumber(regions.length),
                regions: fmtList(regions.map((r) => regionShort(r.meta))),
              }),
              onActivate: () => openRegionsDialog(names.title, regions),
            }
          : null,
      ]),
    ]),
    // Threatened animals say so along the bottom of the card.
    conservationFooter(w.id, region?.meta.id),
  ]);
  const mark = (nq: string): void => {
    title.replaceChildren(...highlight(names.title, nq));
    if (sub) sub.replaceChildren(" · ", ...highlight(names.sub, nq));
  };
  mark("");
  // Findable by every name, not only the displayed one: a French reader who
  // knows the animal as "monarch" should still land on it.
  return { hay: norm(`${names.title} ${names.sub} ${w.common} ${w.latin ?? ""}`), node, mark };
}

/** The regions figure's tap target: the names in full, each linking to that
 *  region's wildlife. The hover tooltip already names them for a pointer; this
 *  is how a phone reads them at all, and how either gets somewhere from them. */
function openRegionsDialog(animal: string, regions: RegionDef[]): void {
  openTermDialog({
    icon: "📍",
    term: t("wildlife.inRegionsTitle", { n: fmtNumber(regions.length) }),
    plain: t("wildlife.inRegionsBody", { animal, n: fmtNumber(regions.length) }),
    extra: [
      el("ul", { class: "term-dialog-links" }, regions.map((r) =>
        el("li", {}, [el("a", { href: indexHref(r.meta.id, null) }, regionName(r.meta))])
      )),
    ],
  });
}

/** "📍 Native to <region> · <region>" — an animal's regions as pills, each a
 *  link to that region's wildlife. The animal's own page has the room to name
 *  them; the index cards carry the count instead (see `wildlifeCard`). */
function regionPills(regions: RegionDef[]): HTMLElement {
  // Past two, the pills become a count that opens the full names
  // (`regionLinks`), so a widespread animal's head stays two lines tall.
  const node = regionLinks(
    el("span", { class: "region-pills-k" }, t("wildlife.nativeTo")),
    regions.map((r) => ({
      name: regions.length > 2 ? regionName(r.meta) : regionShort(r.meta),
      href: indexHref(r.meta.id, null),
      title: t("wildlife.regionPillTitle", { region: regionName(r.meta) }),
    })),
    "region-pill",
  );
  node.classList.add("region-pills");
  return node;
}

// ---- #/wildlife/<id> — one animal ----
export async function renderWildlife(main: HTMLElement, param?: string): Promise<void> {
  clear(main);

  // "in/<region>[/<group>]" is an index, not an animal — and it's checked on
  // the whole param, before the split below, because `in` is nobody's id.
  const route = wildlifeRegionParam(param);
  if (route) {
    const region = REGIONS.find((r) => r.meta.id === route.regionId);
    if (!region) {
      renderUnknownRegion(main, route.regionId);
      return;
    }
    const kind = route.groupSlug ? wildlifeKindRoute(route.groupSlug) : undefined;
    if (route.groupSlug && !kind) {
      renderNotFound(main, param ?? "");
      return;
    }
    renderWildlifeIndex(main, { region, kind });
    return;
  }

  const id = (param ?? "").split("/")[0];
  const w = getWildlife(id);
  if (!w) {
    // Not an animal — it may still be a group ("…/butterflies").
    const kind = wildlifeKindRoute(id);
    if (kind) {
      renderWildlifeIndex(main, { kind });
      return;
    }
    renderNotFound(main, id);
    return;
  }
  document.title = t("wildlife.docTitle", { animal: commonName(w) });
  if (wildlifeUntranslated([w])) reportUntranslated(t("wip.wildlife"));

  const supports = await plantsForWildlife(w.id);
  const label = wildlifeKindLabel(w.kind);
  const names = nameLines(w);

  // Group the supporting plants by region, in the app's usual region order.
  const byRegion = REGIONS.map((r) => ({
    region: r,
    items: supports.filter((s) => s.region.meta.id === r.meta.id),
  })).filter((g) => g.items.length);

  const hostTies = supports.filter((s) => s.link.support === "host");
  // Where it raises young or sits out the winter, as opposed to where it eats:
  // a bird's nest site and a caterpillar's food plant are the same promise from
  // the plant's side, so they earn a tile of their own rather than a footnote.
  const shelter = supports.filter((s) => s.link.support === "shelter").length;
  // What it eats off the plant itself — a tortoise's wiregrass. Food, so it is
  // never counted as shelter.
  const graze = supports.filter((s) => s.link.support === "graze").length;
  const soleTies = supports.filter((s) => relianceOf(s.link) === "sole");
  // Two tiles, or one? Across the catalog these count different plants — most
  // caterpillar hosts are one of several a butterfly could use, and a couple of
  // make-or-break ties aren't hosts at all (a black grouse's cover, a
  // nutcracker's seed). But for an animal like the monarch every host *is* its
  // only option, and then "Host 5" beside "Vital 5" is the page saying one
  // thing twice. Compared as sets, not counts: equal totals over different
  // plants are two real facts.
  const soleKeys = new Set(soleTies.map(tieKey));
  const hostsAllVital = hostTies.length > 0 && hostTies.every((s) => soleKeys.has(tieKey(s)));

  // The chosen photograph, if there is one. Keyed to the first region this
  // animal is documented in, which is the one whose plants the page leads with
  // — a swallowtail on the Atlantic coast is not the same picture as its cousin
  // in Florida.
  const hero = wildlifeHero(w, byRegion[0]?.region.meta.id);

  main.append(
    el("article", { class: "plant plant-animal" }, [
      el("p", { class: "region-tag", style: "margin:0 0 0.4rem;font-size:0.9rem;color:var(--ink-soft)" }, [
        el("a", { href: "#/wildlife" }, t("wildlife.allWildlife")),
        "  ·  ",
        el("a", { href: `#/wildlife/${KIND_SLUGS[w.kind]}` }, [wildlifeIcon(w.kind), ` ${label.title}`]),
      ]),
      // Its picture and name on the left, everything written about it on the
      // right — but only on a laptop. (The blurb used to sit under the photo,
      // leaving the right column two short lines tall beside it.) Both wrappers are `display: contents` below that breakpoint,
      // so on a phone this is the single stack it has always been. (The same
      // pair a plant's page uses; see "Profile pages on a laptop".)
      el("div", { class: "plant-cols" }, [
        el("div", { class: "plant-col" }, [
          // The photograph where one has been chosen, the drawn kind glyph where
          // none has — the same two layouts a plant's profile has, and the same
          // reason for the float: a name, a binomial and a row of region pills are
          // shorter than a photograph is tall, and a flex column would leave
          // that difference blank.
          el("div", { class: hero ? "plant-head plant-head-photo" : "plant-head" }, [
            hero ?? el("div", { "aria-hidden": "true", style: "line-height:1;flex:0 0 auto" }, [wildlifeSilhouette(glyphKeyFor(w.kind, w.inat?.iconic), 44)]),
            el("div", {}, [
              el("h2", { class: "plant-name", style: "margin:0" }, names.title),
              names.sub ? el("div", { class: names.subIsLatin ? "plant-latin" : "plant-latin plant-foreign" }, names.sub) : null,
              // Not a "Native animal" badge: every animal in the catalog is one,
              // and the sourced sentence below says so properly. What's worth a
              // glance here is *where* — each region a tap away from the rest of
              // the wildlife it shares a list with.
              regionPills(byRegion.map((g) => g.region)),
            ]),
          ]),
        ]),
        el("div", { class: "plant-col" }, [
          // The .plant card has no padding of its own (media can run full-bleed),
          // so all the loose text lives in a .plant-body to get the usual
          // gutters. It's in two halves: what this animal *is*, then what we
          // can vouch for. `-lead` and `-rest` between them add up to exactly
          // one .plant-body's padding, so the phone stack is unchanged.
          el("div", { class: "plant-body plant-body-lead" }, [
            el("p", { style: "margin:0" }, wildlifeBlurb(w)),
            // Where somebody has assessed it. The region shown is the first one
            // it lives in, matching the photograph above it.
            conservationNote(w.id, byRegion[0]?.region.meta.id, "animal"),
          ]),
          el("div", { class: "plant-body plant-body-rest" }, [
            // Where it's native, and who says so (authority names linked). It
            // used to open "A native animal." — which the 📍 pills opposite
            // have already said, and the index says once for the whole
            // catalog. What's left is the part that isn't repeated anywhere:
            // the range beyond our regions, and its source.
            el("p", { class: "confidence wildlife-vouch" }, [
              el("span", { "aria-hidden": "true" }, "🌿 "),
              ...citation(w.nativeBasis),
            ]),
            // Who was asked, region by region, and what they said (`npm run
            // wildlife:native`). The sentence above was written once; these
            // are re-asked.
            ...faunaEvidenceLines(w.id, byRegion.map((g) => g.region.meta.id)),
            speciesLink(w),
            // How many of the plants below raise its young, shelter it, or
            // have no substitute — but only on a list too long to tally by
            // eye. Every one of those facts is a chip on the card that carries
            // it, so on a page with three plants the tiles are the reader
            // counting to three for us.
            supports.length > LONG_LIST
              ? reachTiles(w, names.title, {
                  hosts: hostsAllVital ? 0 : hostTies.length,
                  graze,
                  shelter,
                  soleCount: soleTies.length,
                })
              : null,
          ]),
        ]),
      ]),
    ]),
  );

  // What its caterpillar looks like — the stage a gardener finds on the plant.
  const young = caterpillarOf(w, byRegion.map((g) => g.region.meta.id));
  if (young) main.append(caterpillarSection(young));

  // "See it near you" — real iNaturalist sightings of this animal near the user
  // (or in a region it's found in). Null for informal groups with no single taxon.
  const nearby = wildlifeNearbySection(w);
  if (nearby) main.append(nearby);

  // The plants themselves, region by region — each heading carrying its own
  // count. That figure used to sit in a tile above ("Plants for it / 18 / on
  // our lists"), which is a number introducing itself two screens from the list
  // it counts. It belongs on the list's own header.
  const filterRows: FilterRow[] = [];
  const sections: FilterSection[] = [];
  const groups = byRegion.map((group) => {
    const rows = group.items.slice().sort(sortByStrength).map(supportRow);
    const node = el("section", {}, [
      sectionHeading(
        `#/regions/${group.region.meta.id}`,
        "📍",
        regionName(group.region.meta),
        fmtNumber(group.items.length),
      ),
      // A grid, not a stack: one column at phone width, as many as fit on a
      // laptop (see `.wildlife-supports`). An animal with a dozen plants was
      // a dozen full-width rows down the middle of a desktop window.
      el("div", { class: "wildlife-supports" }, rows.map((r) => r.node)),
    ]);
    filterRows.push(...rows);
    sections.push({ node, rows });
    return node;
  });

  // The total, where a total belongs: at the head of the list it counts. Only
  // where there's more than one region under it — with one, the region's own
  // heading is already carrying the same number a line below.
  if (byRegion.length > 1) {
    main.append(sectionTitle("🌱", t("wildlife.plantsHeading"), fmtNumber(filterRows.length)));
  }
  // The roster's filter, on the pages that need one — same rule as the tiles.
  if (filterRows.length > LONG_LIST) main.append(plantFilterField(filterRows, sections));
  // The regions as one flow of columns on a laptop — down the left, then the
  // right, the way a newspaper fills a page — so a region with one plant no
  // longer leaves a half-empty row, and six short lists don't stack into a
  // tower. One column on a phone (see `.wildlife-regions`).
  main.append(el("div", { class: "wildlife-regions" }, groups));

  main.append(
    coverageLine(),
    el("div", { class: "btn-row", style: "margin-top:1rem" }, [
      // "All wildlife" is the back-trail at the top; this row goes on.
      el("button", { class: "btn btn-primary", onClick: () => navigate("location") }, t("wildlife.rankForSpot")),
    ]),
  );
}

/**
 * What Indigene can vouch for about one animal, as scannable tiles: the plants
 * that support it, the ones it raises its young on or shelters in, and the ones
 * it has no substitute for. Each opens the same explain-it dialog a plant's
 * tiles do, so the sentence that used to carry this survives where somebody
 * actually asks for it.
 */
function reachTiles(
  w: Wildlife,
  animal: string,
  counts: { hosts: number; graze: number; shelter: number; soleCount: number },
): HTMLElement | null {
  const tiles: Stat[] = [];
  if (counts.hosts) {
    tiles.push({
      icon: "🐛",
      label: t("wlStat.host.label"),
      value: fmtNumber(counts.hosts),
      explain: t("wlStat.host.explain", { animal }),
    });
  }
  if (counts.graze) {
    tiles.push({
      icon: "🍃",
      label: t("wlStat.graze.label"),
      value: fmtNumber(counts.graze),
      explain: t("wlStat.graze.explain", { animal }),
    });
  }
  if (counts.shelter) {
    tiles.push({
      icon: "🏠",
      label: t("wlStat.shelter.label"),
      value: fmtNumber(counts.shelter),
      explain: t("wlStat.shelter.explain", { animal }),
    });
  }
  if (counts.soleCount) {
    tiles.push({
      icon: "⭐",
      label: t("wlStat.sole.label"),
      value: fmtNumber(counts.soleCount),
      explain: tn("wlStat.sole.explain", counts.soleCount, { animal }),
    });
  }
  // Nothing left to show for a plain nectar tie — an empty grid would be a
  // heading's worth of space saying nothing.
  if (!tiles.length) return null;
  // `figures`: every value here is a plain count of the plants below, so the
  // count leads and the label is its caption — the same tiles a saved spot
  // carries. Each label is the word the cards below wear on their own chips, so
  // the tile and the plants it counts say the same thing: Host, Shelter, and
  // "Vital" for the make-or-break tie — one word short enough to hold in a tile
  // at the 360 px floor, in English and French alike.
  return statTiles(tiles, t("wlStat.glance", { animal: commonName(w) }), { figures: true });
}

/** One tie, identified by the plant *and* the region it's listed in — the same
 *  plant is a separate row on each region's list, and the tiles count rows. */
function tieKey(s: PlantSupport): string {
  return `${s.region.meta.id}/${s.plant.id}`;
}

// Strongest dependence first: sole > narrow > broad, then host over other
// support kinds, then alphabetical — so the make-or-break plants lead.
const RELIANCE_RANK = { sole: 0, narrow: 1, broad: 2 } as const;
function sortByStrength(a: PlantSupport, b: PlantSupport): number {
  const ar = RELIANCE_RANK[relianceOf(a.link)];
  const br = RELIANCE_RANK[relianceOf(b.link)];
  if (ar !== br) return ar - br;
  const ah = a.link.support === "host" ? 0 : 1;
  const bh = b.link.support === "host" ? 0 : 1;
  if (ah !== bh) return ah - bh;
  // Sorted by the name the reader actually sees, in their own collation —
  // "Épicéa" files under E in French, not after Z.
  return commonName(a.plant).localeCompare(commonName(b.plant), getLang());
}

// A plant row on an animal's page. The card is a plain div (not a link) so the
// tie chips can be real buttons; the plant name is the link to its profile.
//
// What it says is deliberately short: the name, the tie, and who says so. The
// sentence explaining the tie in full lives on the plant's own page — a dozen
// of them stacked here turned a list you scan into a page you read.
function supportRow(s: PlantSupport): FilterRow {
  const p = s.plant;
  const names = nameLines(p);
  const title = el("a", { href: `#/plants/${p.id}`, style: "color:inherit" });
  const sub = el("div", { class: "plant-latin", style: "font-size:0.85rem" });
  const node = el("div", { class: "card support-row" }, [
    // The plant's own photograph, and still the way into its page: this slot
    // was already the link, so it keeps its label rather than becoming a
    // decorative square beside one.
    plantThumb(p.id, p.form, {
      regionId: s.region.meta.id,
      href: `#/plants/${p.id}`,
      label: t("wildlife.fullProfile", { name: names.title }),
      attrs: { style: "flex:0 0 auto" },
    }),
    el("div", { class: "support-row-text" }, [
      el("div", { style: "font-weight:700" }, [
        title,
        // A word joiner keeps the star from wrapping onto a line alone.
        p.keystone ? "\u2060" : null,
        p.keystone
          ? el("span", {
              title: t("explore.keystoneTitle"),
              role: "img",
              "aria-label": t("explore.keystoneLabel"),
              class: "name-mark",
            }, [keystoneIcon(13)])
          : null,
      ]),
      sub,
      el("div", { style: "display:flex;flex-wrap:wrap;gap:0.3rem;margin-top:0.35rem" }, tieTags(s)),
    ]),
    // Every relationship shows its source, with authority names linked out.
    // The word "Source:" is only there for a screen reader now: on screen the
    // magnifier and a row of linked authorities say it, and this line repeats
    // once per card down a list of twenty.
    //
    // A child of the card, not of the text column: set beside the thumbnail it
    // was a citation in a two-thirds measure, wrapping to three lines under
    // a picture with nothing beside it. It gets the card's full width instead.
    el("div", { class: "support-row-source" }, [
      el("span", { "aria-hidden": "true" }, "🔎 "),
      el("span", { class: "sr-only" }, t("card.source")),
      ...citation(s.link.basis),
    ]),
  ]);

  // The names carry the filter's underlining, the way a roster row and a search
  // result do — so a row that stayed on screen says which word kept it there.
  const mark = (nq: string): void => {
    title.replaceChildren(...highlight(names.title, nq));
    sub.replaceChildren(...highlight(names.sub, nq));
  };
  mark("");
  return { hay: norm(`${commonName(p)} ${p.common} ${p.latin}`), node, mark };
}

/** The same type-to-narrow field a region's roster carries, over one animal's
 *  plants. Same words, same behaviour — it's the same list of plants. */
function plantFilterField(rows: FilterRow[], sections: FilterSection[]): HTMLElement {
  return filterField(rows, sections, {
    label: t("region.filterAria"),
    placeholder: t("region.filterPlaceholder"),
    count: (shown, total, q) =>
      tn("region.filterCount", shown, { shown: fmtNumber(shown), total: fmtNumber(total), q }),
    fallback: (q) => [
      t("region.filterNone"),
      el("a", { href: `#/plants?q=${encodeURIComponent(q)}` }, t("region.filterSearchAll")),
      t("region.filterNoneRest"),
    ],
  });
}

// A deep link to the animal's own record where a stable scheme exists (BAMONA
// for insects, All About Birds for single birds). Null for groups/multi-species.
function speciesLink(w: Parameters<typeof speciesRecordUrl>[0]): HTMLElement | null {
  const rec = speciesRecordUrl(w);
  if (!rec) return null;
  return el("p", { style: "margin:0.3rem 0 0;font-size:0.9rem" }, [
    el("span", { "aria-hidden": "true" }, "🔗 "),
    t("wildlife.speciesRecord"),
    el("a", { href: rec.url, target: "_blank", rel: "noopener", class: "src-link" }, `${rec.name} →`),
  ]);
}

// The tie as one-word, tap-to-explain chips with monochrome glyphs: the role
// ("Host", "Nectar") always, then a strength chip only when it's notable —
// "Vital" (make-or-break) or "Specialist". A generalist tie shows no
// strength chip, so an unmarked plant reads as "one of many" without clutter.
// Each chip carries its own pill color (see the `.tag-*` rules).
//
// The role chip's dialog also carries this pair's own sentence — what *this*
// plant gives *this* animal. It used to be printed under every card, which is
// a paragraph per row on a list you're scanning; the reader who wants it taps
// the chip that makes the claim.
function tieTags(s: PlantSupport): HTMLElement[] {
  const kind = s.link.support;
  const note = supportNote(s.plant.latin, s.link, s.region.meta.id);
  const role = {
    ...supportLabel(kind),
    glyph: () => supportIcon(kind),
    extra: note ? [el("p", { style: "margin:0 0 0.9rem" }, note)] : undefined,
  };
  const tags = [termTag(role, kind)];
  const r = relianceOf(s.link);
  if (r !== "broad") {
    const strength = { ...relianceLabel(r), glyph: () => relianceIcon(r) as SVGElement };
    tags.push(termTag(strength, r));
  }
  return tags;
}

/** A `#/wildlife/in/<something>` that isn't a region we cover. */
function renderUnknownRegion(main: HTMLElement, id: string): void {
  main.append(
    el("h2", { class: "step-title" }, t("wildlife.noSuchRegionTitle")),
    el("p", { class: "step-lede" }, t("wildlife.noSuchRegionLede", { id })),
    regionFilter({}, mappedWildlifeCount()),
    el("div", { class: "btn-row" }, [
      el("a", { class: "btn btn-primary", href: "#/wildlife" }, t("wildlife.allWildlifePlain")),
      el("button", { class: "btn btn-secondary", onClick: () => navigate("plants") }, t("wildlife.browsePlantsShort")),
    ]),
  );
}

function renderNotFound(main: HTMLElement, id: string): void {
  main.append(
    el("h2", { class: "step-title" }, t("wildlife.notFoundTitle")),
    el("p", { class: "step-lede" }, t("wildlife.notFoundLede", { id })),
    el("div", { class: "btn-row" }, [
      el("button", { class: "btn btn-primary", onClick: () => navigate("wildlife") }, t("wildlife.notFoundBrowse")),
      el("button", { class: "btn btn-secondary", onClick: () => navigate("plants") }, t("wildlife.browsePlantsShort")),
    ]),
  );
}
