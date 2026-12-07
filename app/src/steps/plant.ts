import { clockIcon } from "../components/control-icons";
// A plant's own page, at a stable, shareable URL (#/plants/<id>, canonically
// …/plants/<id>). This is the reverse of the main flow: the plant is fixed and
// the question is whether a spot deserves it. The verdict has exactly three
// honest levels — ideal, decent, unsuitable — and is computed with the same
// fit math and hard gates as the ranked list.
import { renderEssential, essentialParam } from "./essential";
import { emojiSpan } from "../lib/emoji";
import { el, clear, toast } from "../ui";
import { navigate, store, resetDraft, resultsTrail, keepTrail, openSavedSpot } from "../state";
import { fetchSite } from "../lib/site";
import { searchPlaces, placeLabel, nearestPlaceName } from "../lib/geocode";
import { manualSunEstimate } from "../lib/solar";
import { findPlant, assessSpot, plantShareUrl } from "../lib/explore";
import { savedSpotsThatSuit } from "../lib/saved-fit";
import { activeEntry } from "../lib/plant-view";
import { renderPlantPhotos, PHOTOS_ROUTE, photosHref } from "./plant-photos";
import type { PlantEntry, Suitability } from "../lib/explore";
import { tiesByKind, wildlifeForPlant } from "../lib/wildlife";
import { parseBasis, type BasisPart } from "../lib/basis";
import { lookalikesForPlant } from "../lib/lookalikes";
import { ornamentalsForPlant } from "../lib/alternatives";
import { latPlain, lonPlain } from "../lib/plain";
import { wildlifeByKind } from "../components/wildlife-chips";
import { caterpillarList } from "../components/caterpillars";
import { caterpillarWhy } from "../components/roster-controls";
import { caterpillarsForPlant } from "../lib/caterpillars";
import { SCORE_KEYS, scoreLabel, propagationMethod, sunLabel } from "../lib/plain";
import { confidenceMeter, CONFIDENCE_ROUTE } from "../components/confidence-meter";
import { techniqueFor, techniqueHref } from "../lib/planting";
import { citation } from "../components/citation";
import { silhouetteFor } from "../components/plant-card";
import { heroPhotoFor } from "../lib/hero-photo";
import { floraEvidenceLine, nativeEvidenceLine } from "../components/native-evidence";
import { conservationNote } from "../components/conservation-note";
import { pressureTags } from "../components/pioneer-card";
import { pioneerFor } from "../lib/pioneers";
import { PIONEER_ICON } from "../data/pioneers";
import { heroFigure } from "../components/hero-figure";
import { traitBadges } from "../components/trait-badges";
import { gardenChecksList } from "../components/garden-checks";
import { CHECKED_TRAITS } from "../lib/traits";
import { regionLinks, regionSwitch as switchRow } from "../components/region-list";
import { statGrid } from "../components/stat-card";
import { drawSizeViz } from "../components/size-viz";
import { entryForPlant, deepLinks } from "../lib/registry";
import { nearbyObservationsSection } from "../components/nearby-observations";
import { plantedControl } from "../components/planted-control";
import { anchoredHeading } from "../components/anchor-head";
import { plantSectionHref, isHashRoute } from "../lib/routes";
import { privacyNote } from "../components/privacy-link";
import type { Plant, SiteData, SunEstimate } from "../types";
import { t, tn, tx, fmtNumber } from "../lib/i18n";
import { length, humanHeightLabel } from "../lib/units";
import { commonName, nameLines, regionName, regionShort } from "../lib/names";
import { prose, propagationNote, pioneerNote, isUntranslated, lookalikesUntranslated, alternativesUntranslated } from "../lib/prose";
import { reportUntranslated } from "../components/wip-banner";
import { richText } from "../components/rich-text";

// The anchorable cards below the profile. Each one's address is a fragment on
// the plant's own canonical path — `…/plants/<slug>#nearby` — so the link both
// reloads that card *and* previews as the plant when it's pasted somewhere; see
// `plantSectionHref` in lib/routes.ts for why the fragment form and not a
// route. Every heading shows the mark that hands it over
// (`components/anchor-head.ts`). Listed in the order they appear in the phone
// stack.
const SECTIONS = ["needs", "resilience", "ecosystem", "caterpillars", "nearby", "propagation", "spot", "sources", "references"] as const;

type Section = (typeof SECTIONS)[number];
const sectionDomId = (s: Section): string => `sec-${s}`;

export async function renderPlant(main: HTMLElement, param?: string): Promise<(() => void) | void> {
  clear(main);
  const raw = param ?? "";
  // `plants/essential[/<region>]` is the essential-plants page, not a plant.
  const essential = essentialParam(raw);
  if (essential !== undefined) return renderEssential(main, essential);
  const slash = raw.indexOf("/");
  const slug = slash >= 0 ? raw.slice(0, slash) : raw;
  // Which card a link asked to be opened at. Two forms are read:
  //
  //   - `…/plants/<slug>#spot` — a fragment on the plant's own path. This is
  //     what the page hands out, because it is the one that previews as the
  //     plant when somebody pastes it (see `plantSectionHref`).
  //   - `#/plants/<slug>/spot` — the older route form, which shipped before and
  //     is still honoured so nothing that was already linked breaks. It is
  //     upgraded below rather than merely tolerated: left alone, a reader who
  //     arrived on one and re-shared their address bar would pass on the form
  //     that unfurls as the generic site card.
  const fromRoute = slash >= 0 ? raw.slice(slash + 1) : "";
  // `…/plants/<slug>/photos` is not a card on this page — it is a page of its
  // own, with its own file and its own title. So it is read off the *route*
  // before any fragment is considered: a gallery opened at a fragment is still
  // the gallery, not this profile scrolled somewhere.
  if (fromRoute === PHOTOS_ROUTE) {
    renderPlantPhotos(main, slug);
    return;
  }
  const fromFragment = isHashRoute(location.hash) ? "" : location.hash.slice(1);
  const wanted = fromFragment || fromRoute;
  const section = (SECTIONS as readonly string[]).includes(wanted) ? (wanted as Section) : null;

  const entries = await findPlant(slug);
  if (!entries.length) {
    renderNotFound(main, slug);
    return;
  }

  // Which region's row to show. Not `entries[0]`: that is whichever region sits
  // earliest in the REGIONS array, which is nobody's region in particular.
  const active = activeEntry(entries);
  // `region` feeds the "check your spot" lede, which names the region whose
  // figures are on screen — so it has to follow the active row too, or the
  // checker offers to test a spot against a region the page isn't showing.
  const { plant, region } = active;
  document.title = t("plant.docTitle", { name: commonName(plant), latin: plant.latin });

  // Some of the catalog's writing is still in English (see lib/prose). Reported,
  // not rendered — main.ts puts the banner at the top of the page.
  // The look-alike writing is part of the same promise: a page that is otherwise
  // fully in the reader's language mustn't quietly grow an English section.
  const allLookalikes = entries.flatMap((e) => lookalikesForPlant(e.region.meta.id, e.plant.id));
  const allAlternatives = entries.flatMap((e) => ornamentalsForPlant(e.region.meta.id, e.plant.id));
  if (
    isUntranslated(plant, region.meta.id) ||
    lookalikesUntranslated(plant.latin, allLookalikes, region.meta.id) ||
    allAlternatives.some(({ ornamental, link }) => alternativesUntranslated(ornamental.latin, [link]))
  ) {
    reportUntranslated(t("wip.plant"));
  }

  // Arrived by tapping a card in the ranked list for a spot? Then this page is
  // a detour, and a detour needs a way back — at the top, before the reading,
  // where an escape hatch belongs, and again at the bottom in place of the
  // browse-everything button, which is the wrong "more plants" for someone who
  // has a list of their own waiting.
  const fromList = resultsTrail.open;

  // Pieces that sit in a different column on a laptop than in the phone's
  // stack (see `onLaptop`); each move's listener is dropped with the page.
  const unplace: Array<() => void> = [];
  // "See it growing near you" follows the ecosystem card on a phone. On a
  // laptop it goes under the spot check — both ask where you are — because the
  // left column otherwise ran a screenful longer than the right.
  const nearby = nearbyObservationsSection(plant);
  const sources = sourcesSection(plant, entries, region.meta.id);
  const references = referencesSection(plant);
  const sectionsRight = el("div", { class: "plant-sections-col" }, [
    suitabilityChecker(entries),
    sources,
    references,
  ]);

  main.append(
    ...(fromList ? [el("p", { class: "back-trail" }, [
      el("a", { href: "#/results" }, t("plant.backToList")),
    ])] : []),
    profile(plant, entries),
    // The sections below the profile, in two columns on a laptop and one on a
    // phone. The split is by position: reading down the left column and then
    // the right gives the order a phone stacks them in, bar the one card
    // `onLaptop` moves to balance the columns. (`.plant-sections` and its columns are `display: contents` until the
    // laptop breakpoint, so on a phone these wrappers don't exist at all.)
    //
    // "Check your spot" heads the second column and the databases close the
    // page: one is what a reader came here to do, the other is where they go
    // when this page has run out of answers. Reference material belongs after
    // the thing it backs up, not in front of it.
    el("div", { class: "plant-sections" }, [
      el("div", { class: "plant-sections-col" }, [
        // A link straight to the ecosystem card is a request for the detail in
        // it, so it arrives with every "what does this mean?" already open —
        // see `ecosystemSection`.
        needsSection(plant, region.meta.id),
        ...(resilienceSection(plant, region.meta.id) ?? []),
        ecosystemSection(plant, entries, region.meta.id, section === "ecosystem"),
        caterpillarsSection(entries),
        nearby,
        propagationSection(plant, region.meta.id),
      ]),
      sectionsRight,
    ]),
    el("div", { class: "btn-row", style: "margin-top:1.25rem" }, [
      fromList
        ? el("button", { class: "btn btn-primary", onClick: () => navigate("results") }, t("plant.backToListShort"))
        : el("button", { class: "btn btn-secondary", onClick: () => navigate("plants") }, t("plant.more")),
      el("button", { class: "btn btn-secondary", onClick: () => navigate("") }, t("browse.home")),
    ])
  );

  if (nearby) unplace.push(onLaptop(nearby, () => sectionsRight.insertBefore(nearby, sources)));

  if (section) revealSection(section);
  // Arrived on the old route form: put the shareable one in the address bar,
  // silently and without a history entry, so what the reader copies from here
  // is the address that previews as this plant.
  if (section && fromRoute && !fromFragment) history.replaceState(history.state, "", sectionAddress(section));

  main.addEventListener("click", onAnchorClick);

  // The way back to the list is kept only for as long as it leads anywhere: go
  // somewhere else from here and the offer is swept, rather than reappearing
  // pages later as a guess about what "back" means.
  const cleanup = (): void => {
    main.removeEventListener("click", onAnchorClick);
    unplace.forEach((f) => f());
    keepTrail(location.hash);
  };

  /**
   * A tap on a heading's `#` mark — answered here rather than by the router.
   *
   * Letting it navigate would work and would be wasteful: the address differs
   * from the one on screen only in which card you want to be looking at, and a
   * re-render for that throws away the hero photograph, every observation
   * thumbnail already fetched, and whatever spot the reader had typed into the
   * checker. So the page moves itself instead, and `replaceState` puts the
   * section's address in the bar without stacking a history entry per tap —
   * back still means "the page I came from", not "the same page, one card up".
   *
   * Only a plain left click is taken: a modified click is someone deliberately
   * opening the section in a new tab, and the `<a>` is real, so it just works.
   *
   * The link is copied too, because "give me the link to this bit" is the whole
   * reason the mark is there, and a reader on a phone has no address bar worth
   * the name to copy it out of.
   */
  function onAnchorClick(e: MouseEvent): void {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    // A region chip switches which figures this page shows. It replaces the
    // history entry rather than adding one, so Back leaves the plant instead
    // of stepping back through every region tapped; the router keeps the chip
    // where it was on screen while the page redraws around it.
    const chip = (e.target as Element | null)?.closest("a.region-chip");
    if (chip instanceof HTMLAnchorElement && main.contains(chip)) {
      e.preventDefault();
      if (!chip.classList.contains("region-chip-on")) location.replace(chip.href);
      return;
    }
    // A heading's `#` mark copies the card's address; a jump link inside the
    // page (`.section-jump`) only goes there.
    const link = (e.target as Element | null)?.closest("a.anchor-link, a.section-jump");
    if (!link || !main.contains(link)) return;
    const wantedSection = (link.getAttribute("href") ?? "").slice(1);
    if (!(SECTIONS as readonly string[]).includes(wantedSection)) return;
    e.preventDefault();
    const address = sectionAddress(wantedSection as Section);
    history.replaceState(history.state, "", address);
    revealSection(wantedSection as Section);
    if (link.classList.contains("anchor-link")) void copyLink(`${location.origin}${address}`);
  }

  /**
   * This card's address: the plant's canonical path, whatever state the page is
   * carrying in its search string, then the fragment naming the card.
   *
   * Spelled out rather than taken from the current URL because it is both what
   * goes in the address bar *and* what goes on the clipboard, and those must be
   * the same string — the whole point of the mark is that what you copy is what
   * a reader will get.
   */
  function sectionAddress(which: Section): string {
    return `${import.meta.env.BASE_URL}plants/${encodeURIComponent(plant.id)}${location.search}#${which}`;
  }

  /**
   * For a plant native to more than one region: which region's figures you are
   * reading, and a tap to read another's.
   *
   * It exists because those figures genuinely differ. Every multi-region plant
   * in the catalog has a different row per region — hardiness zones, mature
   * size, soil pH, the wildlife scores, all of the prose, and for three French
   * trees even the common name. Showing one silently, with a "Native to: A · B"
   * line above implying both, told some readers the wrong thing with a straight
   * face.
   *
   * Single-region plants — 181 of the 198 — get nothing here. There is no
   * choice to offer, and a control with one option is furniture.
   */
  function regionSwitch(p: Plant, all: PlantEntry[], current: PlantEntry): HTMLElement | null {
    if (all.length < 2) return null;
    // Two regions are two chips; three or more, the current one opens a menu
    // of the rest (`switchRow`), so the switch never takes a second line.
    return switchRow(t("plant.figuresFor"), all.map((e) => ({
      name: regionShort(e.region.meta),
      // A hash query, so the plant keeps one address and one share link:
      // which region you are reading is the page's state, not its identity.
      href: `#/plants/${encodeURIComponent(p.id)}?region=${encodeURIComponent(e.region.meta.id)}`,
      current: e.region.meta.id === current.region.meta.id,
    })));
  }

  /**
   * The chosen photograph, in the slot the form drawing occupies — or null when
   * nobody has picked one for this plant, in which case the drawing stays.
   *
   * A *thumbnail that the text wraps around*, not a column. As a flex column it
   * left a block of dead space to its right — a name and a latin binomial are
   * two short lines, the photo is five tall — while pushing the badges and the
   * credit onto rows of their own below. Floating it lets the name, the binomial
   * and the badges sit beside it and then carry on underneath when they run past
   * it, which is what fills that space.
   *
   * The credit travels *with* the photo, inside the float, at the size a credit
   * deserves: the observer's name, one line, truncated rather than wrapped. The
   * licence, the date and the link to the original record are a tap away in the
   * lightbox — the same lightbox, the same wording, and the same single
   * implementation every other iNaturalist photo in the app uses. Spending a
   * full-width row on all of it above the plant's own badges had the priorities
   * backwards.
   *
   * `regionId` is the *active* region, not the first one: a plant native to
   * several regions shows that region's figures (see `activeEntry`), so it has
   * to show that region's photograph too, or the page would picture a Florida
   * live oak beside Maryland's numbers.
   */
  function heroImage(p: Plant, regionId?: string): HTMLElement | null {
    const pick = heroPhotoFor(p.id, regionId);
    return pick ? heroFigure(pick, commonName(p), p.latin) : null;
  }

  /**
   * The way to the plant's other photographs — its leaves, its flowers, its
   * fruit, and whatever iNaturalist has growing near you today.
   *
   * Always offered, even for a plant nobody has picked close-ups for: that page
   * also carries the "see it growing near you" lookup, which works for every
   * plant with a taxon id. So the link is never a door onto an empty room.
   *
   * The label carries no plant name (the page is already about this plant) and
   * no count (it would change width per plant, and the number a reader wants is
   * however many the page has *today*, iNaturalist included).
   */
  function photosLink(p: Plant): HTMLElement {
    return el("a", { class: "plant-photos-link", href: photosHref(p.id, active.region.meta.id) }, [
      el("span", { "aria-hidden": "true" }, "📷 "),
      t("photos.more"),
    ]);
  }

  function profile(p: Plant, all: PlantEntry[]): HTMLElement {
    const hero = heroImage(p, active.region.meta.id);

    const names = nameLines(p);
    const chart = growthChart(p);

    const card = el("article", { class: "plant" }, [
      // The "native to" line and the share control share the top row. The
      // button used to be a full-width secondary at the very bottom of the
      // page, which made sharing look like the last step of reading the plant
      // rather than something you can do the moment you recognise it — and
      // spent a whole row of a phone screen on it. Up here there is slack to
      // the right of a short region name, and none of the reading is displaced.
      el("div", { class: "plant-top" }, [
        el("p", { class: "region-tag", style: "margin:0;font-size:0.9rem;color:var(--ink-soft)" }, [
          regionLinks(t("plant.nativeTo"), all.map((e) => ({
            name: regionName(e.region.meta),
            href: `#/regions/${e.region.meta.id}`,
          }))),
        ]),
        shareButton(p),
      ]),
      // Two columns on a laptop, one stack on a phone: who this plant is, then
      // its numbers. The one piece that changes column is the drawing — see
      // `onLaptop`. The wrappers are `display: contents` below
      // the breakpoint, so on a phone the pieces sit in the card as one stack.
      el("div", { class: "plant-cols" }, [
        el("div", { class: "plant-col" }, [
          // Two layouts, one row of content. The drawing is a flex column beside
          // the text, as it always was. The photograph is a *float*, so the text
          // runs beside it and then under it — a photo is taller than a name and
          // a latin binomial, and a flex column would leave that difference blank.
          //
          // The photos link comes straight after the names, so it lands in the
          // space beside the picture it's about rather than under a row of
          // labels that had wrapped below it.
          el("div", { class: hero ? "plant-head plant-head-photo" : "plant-head" }, [
            hero ?? el("div", { class: "plant-photo", "aria-hidden": "true" }, [silhouetteFor(p.form)]),
            el("div", {}, [
              el("h2", { class: "plant-name", style: "margin:0" }, names.title),
              el("div", { class: names.subIsLatin ? "plant-latin" : "plant-latin plant-foreign" }, names.sub),
              photosLink(p),
              traitBadges(p, true, region.meta.id, CHECKED_TRAITS),
            ]),
          ]),
          // Where it grows wild, in words: its habitat. ("Native to" above
          // already names the region, so this line says what kind of ground.)
          el("p", { class: "kv plant-why" }, [el("span", { class: "k" }, t("plant.whyBelongs")),
            ...richText(prose(p, "nativeNote", region.meta.id))]),
          // Who re-checked that claim, and when. Straight under the sentence it
          // is evidence for — and it says so equally when the checklist
          // disagrees, which is the only way the line means anything.
          nativeEvidenceLine(p.id, region.meta.id),
          // And the region's own floras, where it has them.
          floraEvidenceLine(p.id, region.meta.id),
          // What the assessors say, where they say anything — under the name,
          // because it changes how the plant should be treated rather than
          // whether it suits the spot.
          conservationNote(p.id, region.meta.id),
          // The impostor warning belongs with the plant's identity, so it stays
          // in this column: you read the name, then who gets mistaken for it.
          lookalikeLine(all),
          // And, right after, what this native is a good stand-in for: the
          // reader who came here weighing it against a Bermuda-grass lawn or a
          // barberry hedge.
          alternativeLine(all),
        ]),
        el("div", { class: "plant-col" }, [
          // Which region's figures these are sits directly on top of them. It
          // used to head the whole card, a line under "Native to" — the same
          // regions twice, for two different jobs, with the one it governs a
          // screen further down.
          regionSwitch(p, all, active),
          statGrid(p),
          gardenChecksList(p),
          chart,
          el("div", { class: "plant-body" }, [
            // The level as a meter, linked to the page that says what each
            // level means — the explanation lives there once, not here 600 times.
            el("div", { class: "confidence" }, [
              el("a", { class: "confidence-row", href: CONFIDENCE_ROUTE }, [
                el("span", { class: "confidence-label" }, t("card.confidence")),
                confidenceMeter(p.confidence),
                el("span", { class: "confidence-arrow", "aria-hidden": "true" }, "→"),
              ]),
              // The sources themselves are in their own card, each beside the
              // claim it backs; this only points there.
              el("p", {}, [
                el("a", { class: "section-jump", href: plantSectionHref("sources") }, `${t("plant.seeSources")} ↓`),
              ]),
            ]),
          ]),
        ]),
      ]),
    ]);
    const identityCol = card.querySelector(".plant-col");
    if (identityCol) unplace.push(onLaptop(chart, () => identityCol.append(chart)));
    return card;
  }

  /**
   * The share control: an icon that grows a label rather than a labelled
   * button that never shrinks.
   *
   * A bare icon is a guessing game and a labelled button is a whole row, so it
   * is both, at different moments. With a pointer, hovering widens it to
   * "🔗 Share" before you commit. With a finger there is no hover to give, so
   * the tap does it: `pressed` holds the label open for a beat as the share
   * sheet comes up, which answers "what did I just press?" at the only moment
   * the question gets asked. Either way the accessible name is the full
   * sentence, so nothing depends on the label being visible.
   */
  function shareButton(p: Plant): HTMLElement {
    const btn = el("button", {
      type: "button",
      class: "share-btn",
      "aria-label": t("plant.share"),
      onClick: () => {
        btn.classList.add("is-pressed");
        // Long enough to read, short enough that it isn't still open when you
        // come back from the share sheet and wonder why.
        setTimeout(() => btn.classList.remove("is-pressed"), 1600);
        void share(p);
      },
    }, [
      el("span", { class: "share-btn-icon", "aria-hidden": "true" }, "🔗"),
      el("span", { class: "share-btn-label", "aria-hidden": "true" }, t("plant.shareShort")),
    ]);
    return btn;
  }

  async function share(p: Plant): Promise<void> {
    const url = plantShareUrl(p.id);
    const data = {
      title: t("plant.shareTitle", { name: commonName(p) }),
      text: t("plant.shareText", { name: commonName(p), latin: p.latin }),
      url,
    };
    if (navigator.share) {
      await navigator.share(data).catch(() => {});
      return;
    }
    await navigator.clipboard?.writeText(url).catch(() => {});
    toast(t("plant.linkCopied"));
  }

  // ---- "Will it work where you want to plant it?" ----
  function suitabilityChecker(all: PlantEntry[]): HTMLElement {
    let lat: number | null = null;
    let lon: number | null = null;
    let site: SiteData | null = null;
    let sun: SunEstimate | null = null;
    let lastVerdict: Suitability | null = null;
    // The town shown for the chosen spot — from the search pick, or reverse-
    // geocoded from a GPS fix. Display only; coordinates are the fallback.
    let spotName: string | null = null;
    let lookingUp = false;

    const verdictEl = el("div", { "aria-live": "polite" });
    const status = el("p", { class: "coords", role: "status", "aria-live": "polite" }, t("plant.noSpot"));

    function renderStatus(): void {
      if (lat == null || lon == null) return;
      // Named when the town lookup landed; otherwise the numbers, each said as
      // what it is — "-75.35570" on its own is a spot only a machine can place.
      const where = spotName ?? `${latPlain(lat)}, ${lonPlain(lon)}`;
      status.textContent = lookingUp ? t("plant.checkingSpot", { where }) : where;
    }

    const sunButtons: { key: "full" | "half" | "shade" | null; label: string }[] = [
      { key: null, label: t("plant.sunUnsure") },
      { key: "full", label: t("plant.sunFull") },
      { key: "half", label: t("plant.sunHalf") },
      { key: "shade", label: t("plant.sunShade") },
    ];
    const sunRow = el("div", { style: "display:flex;flex-wrap:wrap;gap:0.4rem;margin:0.5rem 0" },
      sunButtons.map((b) =>
        el("button", {
          class: "btn btn-secondary",
          style: "flex:1 1 auto;min-height:2.6rem;padding:0.4rem 0.6rem;font-size:0.9rem",
          "aria-pressed": b.key === null ? "true" : "false",
          onClick: (e) => {
            sun = b.key ? manualSunEstimate(b.key) : null;
            sunRow.querySelectorAll("button").forEach((btn) => btn.setAttribute("aria-pressed", "false"));
            (e.currentTarget as HTMLElement).setAttribute("aria-pressed", "true");
            if (lastVerdict) evaluate(); // sharpen an existing verdict live
          },
        }, b.label)
      )
    );

    const locateBtn = el("button", { class: "btn btn-primary btn-block", onClick: locate }, t("plant.checkLocation")) as HTMLButtonElement;

    /**
     * The saved spots this plant already suits, when there are any.
     *
     * Filled in after the database answers, above the manual check — because a
     * reader who has already described a garden shouldn't be asked to describe
     * it again to learn whether this plant belongs in it. Empty until then, and
     * empty forever if nothing suits: the section reads exactly as it did
     * before, and the manual check underneath still gives an honest verdict for
     * any spot, saved or not (see `lib/saved-fit.ts` for why nothing negative
     * is volunteered here).
     */
    const savedFit = el("div", {});
    void savedSpotsThatSuit(all).then((matches) => {
      if (!matches.length) return;
      savedFit.append(
        el("p", { class: "saved-fit-lede" }, tn("plant.savedFit", matches.length)),
        ...matches.map(({ spot, verdict }) =>
          el("button", {
            class: "choice",
            onClick: () => openSavedSpot(spot),
          }, [
            el("span", { class: "choice-title" }, spot.label),
            el("span", { class: "choice-sub" }, [
              el("span", { class: "saved-fit-level" }, [
                verdict.level === "ideal" ? emojiSpan("🌱", "emoji.goodFit") : emojiSpan("🌤", "emoji.fairFit"),
                ` ${verdict.headline}`,
              ]),
              // What that spot is *like*, not the first line of the verdict's
              // reasoning. The reasons are ordered for reading in full, so the
              // first is the hardiness line — which on a spot whose site lookup
              // never landed is "couldn't confirm how cold winters get here",
              // and leading a positive answer with a caveat reads as a warning.
              // The sun answer is the reader's own words about that ground and
              // says why it came out ideal or merely decent. Derived from the
              // hours rather than read off `sun.label`, which was written in
              // whatever language the spot was saved in and would otherwise
              // stay English on a page that had switched to French.
              ...(spot.sun ? [" — ", sunLabel(spot.sun.hours)] : []),
            ]),
          ])
        )
      );
    });

    // The no-GPS fallback: the same town/ZIP search as the main flow — nobody
    // is asked to know coordinates. A pick names the spot directly (its
    // centroid is plenty for a region/climate/soil-grid check).
    const searchInput = el("input", {
      type: "search",
      id: "plant-place-q",
      autocomplete: "off",
      placeholder: t("location.searchPlaceholder"),
      style: "flex:1 1 auto;min-width:0",
    }) as HTMLInputElement;
    const searchBtn = el("button", { class: "btn btn-secondary", style: "flex:none" }, t("location.search")) as HTMLButtonElement;
    const searchOut = el("div", { "aria-live": "polite" });

    async function doSearch(): Promise<void> {
      const q = searchInput.value.trim();
      if (!q) return;
      clear(searchOut);
      searchBtn.disabled = true;
      searchBtn.textContent = t("location.searching");
      try {
        const places = await searchPlaces(q);
        clear(searchOut);
        if (!places.length) {
          searchOut.append(el("div", { class: "note warn" }, t("location.searchNoResults")));
          return;
        }
        searchOut.append(
          ...places.map((p) =>
            el("button", {
              class: "choice",
              onClick: () => {
                clear(searchOut);
                setSpot(p.lat, p.lon, placeLabel(p));
              },
            }, [
              el("span", { class: "choice-title" }, placeLabel(p)),
              el("span", { class: "choice-sub" }, `${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}`),
            ])
          )
        );
      } catch {
        clear(searchOut);
        searchOut.append(el("div", { class: "note warn" }, t("plant.searchOffline")));
      } finally {
        searchBtn.disabled = false;
        searchBtn.textContent = t("location.search");
      }
    }

    function locate(): void {
      if (!("geolocation" in navigator)) {
        toast(t("plant.noGeolocation"));
        return;
      }
      locateBtn.textContent = t("location.locating");
      locateBtn.disabled = true;
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          locateBtn.disabled = false;
          locateBtn.textContent = t("location.update");
          setSpot(pos.coords.latitude, pos.coords.longitude);
        },
        (err) => {
          locateBtn.disabled = false;
          locateBtn.textContent = t("plant.checkLocation");
          toast(err.code === err.PERMISSION_DENIED ? t("plant.denied") : t("plant.noFix"));
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    }

    function setSpot(la: number, lo: number, knownName?: string): void {
      lat = la;
      lon = lo;
      site = null;
      spotName = knownName ?? null;
      lookingUp = true;
      renderStatus();
      clear(verdictEl);
      if (!knownName) {
        // GPS gave us numbers; put a town name on them (display-only nicety —
        // coordinates remain the fallback, and the verdict never depends on it).
        nearestPlaceName(la, lo).then((n) => {
          if (n && lat === la && lon === lo) {
            spotName = t("plant.near", { place: n });
            renderStatus();
          }
        });
      }
      fetchSite(la, lo)
        .then((s) => { site = s; })
        .catch(() => { site = null; })
        .finally(() => {
          if (lat !== la || lon !== lo) return; // a newer spot superseded this one
          lookingUp = false;
          renderStatus();
          evaluate();
        });
    }

    function evaluate(): void {
      if (lat == null || lon == null) return;
      const v = assessSpot(all, site, lat, lon, sun);
      lastVerdict = v;
      const cls = v.level === "ideal" ? "info" : v.level === "decent" ? "warn" : "danger";
      // 🌱 means "plant" everywhere else; here it's the verdict, so say that.
      const emoji = v.level === "ideal" ? emojiSpan("🌱", "emoji.goodFit")
        : v.level === "decent" ? emojiSpan("🌤", "emoji.fairFit")
        : emojiSpan("🛑", "emoji.poorFit");
      clear(verdictEl);
      verdictEl.append(
        el("div", { class: `note ${cls}`, style: "margin-top:0.75rem" }, [
          el("strong", {}, [emoji, ` ${v.headline}`]),
          el("ul", { style: "margin:0.4rem 0 0;padding-left:1.1rem" }, v.reasons.map((r) => el("li", {}, r))),
        ])
      );
      if (v.entry) {
        verdictEl.append(
          el("button", {
              class: "btn btn-secondary btn-block",
              style: "margin-top:0.6rem",
              onClick: () => {
                // Hand the checked spot to the main flow so "what else would
                // thrive here?" is one tap, not a restart.
                resetDraft();
                store.draft.lat = lat;
                store.draft.lon = lon;
                store.draft.site = site;
                store.draft.sun = sun;
                navigate("results");
              },
            }, t("plant.seeEverything"))
        );
      }
    }

    // The gap to the section above comes from that section's own bottom margin
    // (they collapse into one on a phone, and the laptop columns space their
    // cards the same way) — an extra top margin here would double it in a
    // column, where margins no longer collapse.
    return el("section", { class: "card plant-section", id: sectionDomId("spot") }, [
      // No plant name in the heading: it changes width per plant and would
      // wrap the card title on a phone. The page is already about this plant.
      anchoredHeading(t("plant.checkSpotTitle"), plantSectionHref("spot"), t("plant.sectionLink")),
      el("p", { style: "margin:0.3rem 0 0.6rem" },
        t("plant.checkSpotLede", { region: regionName(region.meta) })),
      savedFit,
      // Already got one in the ground? The log is on the spot's page; this
      // hands the plant over to it (see `components/planted-control.ts`).
      plantedControl(all[0].plant.id),
      locateBtn,
      privacyNote(t("plant.checkPrivacy")),
      status,
      el("p", { style: "margin:0.6rem 0 0;font-weight:650" }, t("plant.sunQuestion")),
      sunRow,
      el("div", { style: "margin-top:0.4rem" }, [
        el("p", { style: "font-weight:650;margin:0.6rem 0 0" }, t("plant.noGpsSearch")),
        el("form", {
          onSubmit: (e: Event) => { e.preventDefault(); void doSearch(); },
        }, [
          el("div", { class: "field", style: "margin-top:0.5rem" }, [
            el("label", { for: "plant-place-q" }, t("location.searchLabel")),
            // Capped for the same reason the nearby-photos prompt is (see
            // `.spot-prompt`): a town name doesn't need half a laptop screen,
            // and the two fields on this page shouldn't disagree about that.
            el("div", { class: "town-search-row" }, [searchInput, searchBtn]),
          ]),
        ]),
        searchOut,
      ]),
      verdictEl,
    ]);
  }

  return cleanup;
}

// A standalone card — the same shape the "Want to plant?" tool uses — that a
// link opens the page at. Always open: these used to collapse, but content
// shouldn't hide behind a tap.
//
// The heading carries the card's own address (`components/anchor-head.ts`), so
// every one of these is a place you can send somebody to rather than a place
// you have to describe.
function sectionCard(section: Section, heading: string, body: HTMLElement[]): HTMLElement {
  return el("section", { class: "card plant-section", id: sectionDomId(section) }, [
    anchoredHeading(heading, plantSectionHref(section), t("plant.sectionLink")),
    ...body,
  ]);
}

/** Put a section's address on the clipboard. Best-effort: a browser that
 *  refuses (no permission, insecure origin) still moved the page and still put
 *  the address in the bar, so there is nothing to apologise for. */
async function copyLink(url: string): Promise<void> {
  if (!navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(url);
    toast(t("plant.linkCopied"));
  } catch {
    /* the address bar has it either way */
  }
}

/**
 * What the plant asks of the gardener, in its own card beside the ecosystem
 * services one. The two used to be a pair of paragraphs in the profile ("What
 * it does for you & wildlife", "What it needs from you"), one of them repeating
 * the card below it. The figures a need is measured in — sun, moisture, pH —
 * stay in the tiles; this is the part only words can say.
 */
function needsSection(p: Plant, regionId: string): HTMLElement {
  return sectionCard("needs", t("plant.needsTitle"), [
    el("p", { class: "section-prose" }, richText(prose(p, "careNote", regionId))),
  ]);
}

/**
 * The size drawing, under a title that says what it plots.
 *
 * It had no title, and a caption beneath that restated what the drawing
 * already shows ("Drawn to scale beside a 1.68 m person…"). The drawing labels
 * its own years, heights and the person; the eventual size is the "Full size"
 * tile just above. A screen reader gets the same points the eye does, in one
 * line.
 */
/**
 * Moves `node` with `toLaptop` past the laptop breakpoint, and back to exactly
 * where it was in the phone's stack below it — so a phone never sees the move.
 *
 * For the plant page's two columns: the figures column (a region switch, eight
 * tiles, the height drawing, the source note) is twice as tall as a photo and a
 * paragraph, so on a laptop the drawing closes the identity column instead —
 * "how big does it get?" beside the plant itself — and the left half of the
 * card stops being empty. Returns the listener's removal, for the cleanup.
 */
function onLaptop(node: Element, toLaptop: () => void): () => void {
  const mq = window.matchMedia("(min-width: 64rem)");
  const home = node.parentNode;
  const next = node.nextSibling;
  const place = (): void => {
    if (mq.matches) toLaptop();
    else if (home) home.insertBefore(node, next);
  };
  place();
  mq.addEventListener("change", place);
  return () => mq.removeEventListener("change", place);
}

function growthChart(p: Plant): HTMLElement {
  const points = p.size.map((s) => t("plant.growthPoint", { year: s.year, height: length(s.heightFt) }));
  const canvas = el("canvas", {
    class: "size-viz",
    role: "img",
    "aria-label": t("plant.growthAria", { human: humanHeightLabel(), points: points.join(", ") }),
  }) as HTMLCanvasElement;
  queueMicrotask(() => drawSizeViz(canvas, p));
  return el("figure", { class: "size-figure" }, [
    el("figcaption", { class: "size-title" }, t("plant.growthTitle")),
    canvas,
  ]);
}

/**
 * The seven ecosystem-benefit scores, each with its fixed icon, its bar, and a
 * plain-words gloss that is now folded away until asked for.
 *
 * All seven glosses open at once made the tallest card on the page: seven
 * headings, seven bars and roughly twenty lines of explanation, with no space
 * between any two of them, so the numbers — the part you came for — had to be
 * hunted out of a wall of prose. Folded, the card is a scannable table of seven
 * rows, and the sentence is one hover or one tap away.
 *
 * The glosses are the one thing on this page that can honestly be folded. They
 * explain the *label*, not the plant: "Soaks up rain" already says what
 * "Deep roots that let rainwater sink in instead of running off" says, at
 * greater length. Nothing about this plant in particular hides here — which is
 * the bar the rest of the page is deliberately held to (see `sectionCard`).
 *
 * Three ways in, because a screen is one of three things:
 *   - a pointer: hovering a row opens its gloss, no click needed (CSS only);
 *   - a finger: the row is a real button, and a tap opens it — the chevron is
 *     drawn at rest so there is something to aim at;
 *   - a keyboard: focus opens it, and Enter latches it open.
 *
 * @param expanded Start with every gloss open — what a link straight to this
 *   card means, since asking for the ecosystem section is asking for the
 *   detail in it.
 */
function ecosystemSection(p: Plant, entries: PlantEntry[], regionId: string, expanded: boolean): HTMLElement {
  // An uncounted host figure has no bar to draw; the stat tile says why.
  const keys = SCORE_KEYS.filter((key) => key !== "host" || p.hostLepCount !== null);
  const scoreParts = keys.map((key) => {
    const val = (p.scores as unknown as Record<string, number>)[key];
    const label = scoreLabel(key);
    const whyId = `score-why-${key}`;
    const toggle = el("button", {
      type: "button",
      class: "score-toggle",
      "aria-expanded": expanded ? "true" : "false",
      "aria-controls": whyId,
      onClick: () => {
        const open = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", open ? "false" : "true");
      },
    }, [
      el("div", { class: "score-head" }, [
        el("span", { class: "score-name" }, [el("span", { "aria-hidden": "true" }, `${label.icon} `), label.name]),
        el("span", { class: "score-value" }, `${fmtNumber(val)}${key === "host" ? ` · ${t("card.hostSpecies", { n: fmtNumber(p.hostLepCount ?? 0) })}` : ""}`),
        el("span", { class: "score-chevron", "aria-hidden": "true" }, "›"),
      ]),
      el("div", { class: "score-bar" }, [el("span", { style: `width:${val}%` })]),
    ]);
    return el("li", { class: "score-item" }, [
      toggle,
      el("div", { class: "score-why", id: whyId }, [el("p", { class: "score-why-text" }, label.plain)]),
    ]);
  });
  const feeds = whoItFeeds(entries);
  return sectionCard("ecosystem", t("plant.ecosystemTitle"), [
    // What it gives, in words, then who it gives it to, then the scores: the
    // prose that used to sit in the profile as "What it does for you &
    // wildlife", a screen above the card that measures exactly that.
    el("p", { class: "section-prose" }, richText(prose(p, "givesNote", regionId))),
    ...(feeds ? [feeds] : []),
    el("ul", { class: "score-list score-list-folding" }, scoreParts),
  ]);
}

/**
 * "Caterpillars to look for" — the young of every butterfly and moth this
 * plant raises, as the gardener will find them: on a leaf, looking nothing like
 * the adult in the photograph above. Null where the plant raises none, or its
 * region hasn't been asked about them yet (`lib/caterpillars.ts`).
 */
function caterpillarsSection(entries: PlantEntry[]): HTMLElement | null {
  const list = caterpillarList(caterpillarsForPlant(entries.map((e) => ({ regionId: e.region.meta.id, plantId: e.plant.id }))));
  if (!list) return null;
  return sectionCard("caterpillars", `🐛 ${t("caterpillar.listTitle")}`, [
    el("p", { class: "obs-section-lede" }, [t("caterpillar.listLede"), " ", caterpillarWhy()]),
    list,
  ]);
}

// The named insects and animals this plant supports — the concrete answer to
// "will it bring monarchs?", drawn from the wildlife map. Each links to that
// creature's page, where you can see every other native that supports it.
// Grouped by how each animal uses the plant — caterpillars, nectar, cover — and
// an animal that uses it two ways is in both groups. A plant native to more
// than one region shows the union of its ties.
function whoItFeeds(entries: PlantEntry[]): HTMLElement | null {
  const groups = tiesByKind(entries.map((e) => ({ regionId: e.region.meta.id, plantId: e.plant.id })));
  if (!groups.length) return null;
  return el("div", { style: "margin:0 0 0.8rem" }, [
    el("p", { class: "kv", style: "margin:0 0 0.4rem" }, [el("span", { class: "k" }, t("plant.wildlifeItBrings"))]),
    wildlifeByKind(groups),
  ]);
}

/**
 * "Don't confuse it with" — one line, high on the page, and nothing more.
 *
 * The comparison itself lives on the impostor's own page (`steps/lookalikes.ts`):
 * an impostor is shared across plants and regions, so spelling out every tell
 * here would repeat the same shrub on a dozen plant pages and push this plant's
 * own story below the fold. What belongs *here* is the warning and the way
 * through — the names, so a reader recognises the one they're holding, and a
 * link to how to tell them apart.
 *
 * A plant native to two regions shows the union of its impostors, deduped: a
 * mix-up doesn't stop being true one state over.
 */
function lookalikeLine(all: PlantEntry[]): HTMLElement | null {
  const seen = new Map<string, string>(); // id → name to show
  for (const e of all) {
    for (const { lookalike } of lookalikesForPlant(e.region.meta.id, e.plant.id)) {
      if (!seen.has(lookalike.id)) seen.set(lookalike.id, commonName(lookalike));
    }
  }
  if (!seen.size) return null;
  return el("p", { class: "kv lookalike-line" }, [
    el("span", { class: "k" }, [
      el("span", { "aria-hidden": "true" }, "🕵️ "),
      t("plant.lookalikesTitle"),
    ]),
    ...[...seen].flatMap(([id, name], i) => [
      i > 0 ? " · " : null,
      el("a", { href: `#/lookalikes/${id}` }, name),
    ]),
  ]);
}

/**
 * Resilience: the abuse this plant takes, as self-explaining chips, and the
 * sentence saying where it really does that. A card of its own beside
 * "Growing needs", which is the other half of the same question (what does it
 * need, what will it put up with). It used to be a line in the identity
 * column, where it was the only block not inside the card's padding and ran
 * to the card's edge.
 *
 * Only the *active* region's row, unlike the two lines above it — those name
 * other catalog entries, which are the same wherever you read them, while this
 * is a claim about conditions in one place. A plant on two rosters shows the
 * figures and the paragraphs of the region whose row is on screen
 * (`activeEntry`), and this follows that, or the page would say "takes salt
 * here" about somewhere else.
 *
 * Null when this region has no row for it, which is the ordinary case — the
 * list is eight plants out of a roster of forty or more.
 */
function resilienceSection(p: Plant, regionId: string): [HTMLElement] | null {
  const entry = pioneerFor(regionId, p.id);
  if (!entry) return null;
  return [sectionCard("resilience", `${PIONEER_ICON} ${t("plant.resilienceTitle")}`, [
    el("div", { class: "pioneer-tags" }, pressureTags({ plant: p, entry })),
    el("p", { class: "section-prose pioneer-note" }, pioneerNote(p.latin, entry.note, regionId)),
    el("p", { class: "pioneer-basis" }, [
      el("span", { class: "pioneer-basis-label" }, t("pioneers.basis")),
      " ",
      ...citation(entry.basis),
    ]),
  ])];
}

/**
 * The positive twin of `lookalikeLine`: the common ornamentals this native is a
 * good stand-in for, named and linked. The whole side-by-side case lives on the
 * ornamental's own page (`#/alternatives/<id>`), for the same reason the
 * look-alike comparison does — the same swap would otherwise be printed on
 * every native it fits. A plant on two rosters shows the deduped union.
 */
function alternativeLine(all: PlantEntry[]): HTMLElement | null {
  const seen = new Map<string, string>(); // id → name to show
  for (const e of all) {
    for (const { ornamental } of ornamentalsForPlant(e.region.meta.id, e.plant.id)) {
      if (!seen.has(ornamental.id)) seen.set(ornamental.id, commonName(ornamental));
    }
  }
  if (!seen.size) return null;
  return el("p", { class: "kv lookalike-line" }, [
    el("span", { class: "k" }, [
      el("span", { "aria-hidden": "true" }, "🌿 "),
      t("plant.alternativesTitle"),
    ]),
    ...[...seen].flatMap(([id, name], i) => [
      i > 0 ? " · " : null,
      el("a", { href: `#/alternatives/${id}` }, name),
    ]),
  ]);
}

// "Already have one? Here's how to make more." Every method the plant lists is
// spelled out in plain words (from the shared glossary), so a term like
// "stratification" never appears without the what-you-actually-do beside it.
//
// Each method also says *when* — one line — and links to its own page
// (`#/planting/<slug>`), where the timing is the content: the cue to watch for,
// how long the wait is, and where it usually goes wrong. That belongs there
// rather than here for the same reason the look-alike comparisons do: the same
// three paragraphs about scarification would otherwise be printed on the forty
// plant pages that mention it, pushing this plant's own story below the fold.
function propagationSection(p: Plant, regionId: string): HTMLElement {
  const { methods } = p.propagation;
  const methodItems = methods.map((m) => {
    const g = propagationMethod(m);
    const tech = techniqueFor(m);
    return el("li", { class: "prop-method" }, [
      el("div", { class: "score-head" }, [
        el("a", { class: "prop-method-link", href: techniqueHref(tech) }, [
          el("span", { class: "technique-icon", "aria-hidden": "true" }, tech.icon),
          // The label carries the chevron rather than the anchor: the anchor is
          // a flex row (icon, then label), and a `::after` on it would be laid
          // out as a third column — parking the arrow against the right margin,
          // two lines above the words it belongs to.
          el("span", { class: "prop-method-label" }, g.name),
        ]),
      ]),
      // When to do it: a clock and the window, on a band across the block.
      el("p", { class: "prop-when" }, [
        clockIcon(),
        el("span", { class: "sr-only" }, t("planting.whenLabel")),
        g.when,
      ]),
      el("p", { class: "prop-plain" }, g.plain),
    ]);
  });
  return sectionCard("propagation", t("plant.propagationTitle"), [
    el("p", { class: "kv", style: "margin-top:0.5rem" }, [
      el("span", { class: "k" }, t("plant.forThisPlant")),
      ...richText(propagationNote(p, regionId)),
    ]),
    el("ul", { class: "prop-methods" }, methodItems),
    el("p", { class: "more-link prop-all" }, [
      el("a", { href: "#/planting" }, `${t("planting.allTechniques")} →`),
    ]),
    // Growing more ends with a plant to put in the ground; so does buying one.
    el("p", { class: "more-link prop-all" }, tx("howto.potsWayOn", {
      link: el("a", { href: "#/planting/pots" }, t("howto.pots.title")),
    })),
  ]);
}

/**
 * Every claim on the page beside what backs it. The databases to look the plant
 * up in are a different thing — references, not sources — and keep their own
 * card below.
 *
 * The sources used to be scattered: a line under the confidence meter, another
 * under the propagation methods, the pioneer list's own line, and each wildlife
 * tie's basis shown nowhere on this page. Here they are one list, one row per
 * claim, and a source text shared by several claims (two animals documented by
 * the same records) is printed once with all of them named. Only the row's own
 * sources: `citation` links an authority's name where the row uses it.
 */
function sourcesSection(p: Plant, entries: PlantEntry[], regionId: string): HTMLElement {
  const rows = new Map<string, string[]>(); // source text → the claims it backs
  const add = (claim: string, text: string | undefined): void => {
    const key = text?.trim();
    if (!key) return;
    const claims = rows.get(key) ?? [];
    if (!claims.includes(claim)) claims.push(claim);
    rows.set(key, claims);
  };
  for (const part of parseBasis(p.basis)) add(basisClaim(part), part.text);
  add(t("plantSources.propagation"), p.propagation.basis);
  add(t("plant.resilienceTitle"), pioneerFor(regionId, p.id)?.basis);
  // A plant on two lists shows the union of its ties (`tiesByKind`), so its
  // sources come from every list too.
  for (const e of entries) {
    for (const { wildlife, link } of wildlifeForPlant(e.region.meta.id, e.plant.id)) add(commonName(wildlife), link.basis);
  }
  const claims = el("ul", { class: "score-list" }, [...rows].map(([text, names]) =>
    el("li", { class: "score-item" }, [
      el("div", { class: "score-head" }, el("strong", {}, names.join(" · "))),
      el("p", { class: "score-why" }, richText(text, citation)),
    ]),
  ));
  return sectionCard("sources", t("plantSources.title"), [
    el("p", { style: "margin:0.5rem 0 0.3rem" }, t("plantSources.lede")),
    claims,
    el("p", { class: "more-link" }, [el("a", { href: "#/sources" }, `${t("sources.title")} →`)]),
  ]);
}

/** The claim a `basis` part backs, in the reader's language where it is one of
 *  the figures every plant carries; otherwise its label as written. A
 *  qualifier on the label ("Native status/range (var. patens)") is kept. */
function basisClaim(part: BasisPart): string {
  const named: Partial<Record<BasisPart["kind"], [RegExp, string]>> = {
    native: [/^native status(\/range)?/i, t("plantSources.native")],
    hosts: [/^host count/i, t("plantSources.hosts")],
    size: [/^size/i, t("plantSources.size")],
    confidence: [/^confidence \w+/i, t("card.confidence")],
  };
  if (part.kind === "general" || !part.label) return t("plantSources.general");
  const known = named[part.kind];
  return known ? part.label.replace(known[0], known[1]) : part.label;
}

// Look this plant up in the authoritative botanical & observation databases.
// The links come from the native-plant registry's identifier bag (lib/registry):
// a stable record link where an id is reconciled, and a name search as a graceful
// fallback where it isn't yet — so the section is useful today and gets richer as
// identifiers are filled in. This is the registry's first user-facing use.
function referencesSection(p: Plant): HTMLElement {
  const entry = entryForPlant(p.id);
  const links = entry ? deepLinks(entry) : null;
  // The database *names* are proper nouns and stay as they are; only the
  // one-line description of what each is good for gets translated.
  const SOURCES: { key: string; label: string; sub: string }[] = [
    { key: "powo", label: "Plants of the World Online", sub: t("ref.powo") },
    { key: "ipni", label: "International Plant Names Index", sub: t("ref.ipni") },
    { key: "wfo", label: "World Flora Online", sub: t("ref.wfo") },
    { key: "gbif", label: "GBIF", sub: t("ref.gbif") },
    { key: "usda", label: "USDA PLANTS", sub: t("ref.usda") },
    { key: "itis", label: "ITIS", sub: t("ref.itis") },
    { key: "inaturalist", label: "iNaturalist", sub: t("ref.inaturalist") },
    { key: "wikidata", label: "Wikidata", sub: t("ref.wikidata") },
  ];
  // Two to a row, name over its one-line purpose: eight databases stacked one
  // per row ran longer than any other card on the page.
  const items = SOURCES.filter((s) => links?.[s.key]).map((s) =>
    el("li", {}, [
      el("a", { href: links![s.key] as string, target: "_blank", rel: "noopener" }, `${s.label}\u00a0↗`),
      el("span", { class: "ref-sub" }, s.sub),
    ]),
  );
  const body: HTMLElement[] = [
    el("p", { style: "margin:0.5rem 0 0" }, t("ref.lede")),
    el("ul", { class: "ref-grid" }, items),
  ];
  if (entry?.primaryId) {
    body.push(
      el("p", { class: "confidence", style: "margin-top:0.4rem" }, [
        el("strong", {}, t("ref.identity")),
        el("code", {}, entry.primaryId),
        // One tap to take the code to a database search.
        el("button", {
          type: "button", class: "copy-btn", "aria-label": t("ref.copy"), title: t("ref.copy"),
          onClick: () => {
            navigator.clipboard?.writeText(entry.primaryId!).then(() => toast(t("ref.copied")), () => {});
          },
        }, [copyIcon()]),
      ]),
    );
  }
  return sectionCard("references", t("ref.title"), body);
}

/**
 * Point at the section a link asked for. Runs after the router's own
 * scroll-to-top on the next frame, so it wins.
 *
 * Scrolling is not the answer on its own, and on a laptop it's often not the
 * answer at all: the page lays its cards out in two columns past 1024px, so the
 * card being linked to is frequently already on screen — and scrolling to
 * something the reader can see just moves the page for no reason, then leaves
 * them hunting for what changed. So there are two halves here, and they cover
 * for each other:
 *
 *   - **Move only if it isn't all there.** The same test `#/settings/<card>`
 *     and `#/privacy/<section>` use. `scroll-margin-top` on `.plant-section`
 *     keeps the heading clear of the sticky header.
 *   - **Flash it either way.** A brief brand-green ring and wash (`.is-linked`
 *     in styles.css) says *this one* whether the page moved or not. It fades on
 *     its own; nothing is left highlighted for the reader to dismiss.
 *
 * Focus follows, so a keyboard or screen-reader user arrives where a sighted
 * one is looking and the next Tab lands inside the card.
 */
function revealSection(section: Section): void {
  requestAnimationFrame(() => {
    const target = document.getElementById(sectionDomId(section));
    if (!target) return;
    const box = target.getBoundingClientRect();
    // "Already there" has to mean *visible*, not merely above the fold: the
    // header is sticky, so a card whose top sits at y=30 is thirty pixels of
    // card and the rest under the green bar. Measured rather than assumed —
    // the header wraps to two rows at large text sizes.
    const header = document.querySelector(".app-header")?.getBoundingClientRect().height ?? 0;
    if (box.top < header || box.bottom > window.innerHeight) {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    }
    // Restart the animation when the same heading is tapped twice: a class the
    // element already carries is not a change, and nothing would flash.
    target.classList.remove("is-linked");
    void target.offsetWidth;
    target.classList.add("is-linked");
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  });
}

function renderNotFound(main: HTMLElement, slug: string): void {
  main.append(
    el("h2", { class: "step-title" }, t("plant.notFoundTitle")),
    el("p", { class: "step-lede" }, t("plant.notFoundLede", { slug })),
    el("div", { class: "btn-row" }, [
      el("button", { class: "btn btn-primary", onClick: () => navigate("plants") }, t("plant.notFoundBrowse")),
      el("button", { class: "btn btn-secondary", onClick: () => navigate("") }, t("browse.home")),
    ])
  );
}

/** Two overlapping pages: copy. Drawn in `currentColor`. */
function copyIcon(): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 20 20", width: "16", height: "16", "aria-hidden": "true",
    fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linejoin": "round" })) svg.setAttribute(k, v);
  for (const [x, y] of [[7, 7], [3.5, 3.5]]) {
    const r = document.createElementNS(ns, "rect");
    for (const [k, v] of Object.entries({ x: String(x), y: String(y), width: "9.5", height: "9.5", rx: "1.8" })) r.setAttribute(k, v);
    svg.append(r);
  }
  return svg;
}
