// Translated prose for the catalog.
//
// A plant row carries four paragraphs of hand-written prose — what it gives you,
// what it needs from you, what "native here" means for it, and how to make more
// of it — and a wildlife row carries a blurb plus a note per tie. That's ~33,000
// words across the catalog, all of it authored, none of it lookup-able.
//
// So this is an **overlay, not a requirement**: a locale supplies the paragraphs
// it has, keyed on the taxon's scientific name, and anything missing falls back
// to the English the row was written in. Two consequences, both deliberate:
//
//  - **Adding a plant never breaks a language.** The build doesn't demand a
//    translation the moment a row lands, the way `Dict` does for UI strings.
//    UI strings are a closed set a person can finish; catalog prose grows with
//    every region and would make "add a plant" mean "write it in every
//    language" forever.
//  - **The gap is stated, not hidden.** `proseCoverage()` counts what's missing
//    for a page, and the plant and region screens say plainly when some
//    paragraphs are still showing in English. Silently mixing two languages
//    without saying so is the kind of quiet dishonesty this app avoids
//    everywhere else.
//
// Priority is by *reader*, not by alphabet: the four French regions were
// translated first, because those are the plants a French speaker standing in
// France will actually be handed.
//
// ## One taxon, two regions, two paragraphs
//
// A plant native to more than one region has **a different row per region** —
// hornbeam is "the classic clipped hedge of French gardens" on the Atlantic list
// and "the chêne-charme forest of Lorraine" on the Continental one, and the
// plant page already picks the row for the region you're reading (`activeEntry`
// in `steps/plant.ts`). Twenty-two of the catalog's taxa are like that, and all
// twenty-two differ in their prose.
//
// A table keyed on scientific name alone can only hold one translation for
// those, which would mean picking one region's paragraph and showing it on the
// other region's page. So a key may optionally be **qualified with a region**:
//
//     "Carpinus betulus"                    → the Atlantic paragraphs
//     "Carpinus betulus@france-continental" → the Continental ones
//
// Every plant paragraph is qualified with its region in the end: a locale file
// is written from one region's English, and `locales/prose.fr/index.ts` files
// its plain keys under that region. A plain key used to answer for every
// region's row of the taxon, which handed a French reader in Ireland or
// Michigan another list's paragraphs — about 145 rows per field. Now a row
// with no paragraph for its own region shows its English, and the page says
// so. A qualified entry is **complete for its region** — its own four
// paragraphs and its own wildlife and look-alike ties — so there is never a
// half-and-half row to reason about.
//
// Look-alikes, invasives, wildlife and swaps aren't region rows: their keys
// stay plain and answer everywhere.
import type { AlternativeLink, Invasive, InvasiveMark, InvasiveRemoval, Lookalike, LookalikeLink, Ornamental, Plant, SupportLink, SwapEdge, TellApart, Wildlife } from "../types";
import { getLang } from "./i18n";
import { CATERPILLARS } from "../data/caterpillars";

/** The prose fields on a plant row that a locale may override. */
export type ProseField = "nativeNote" | "careNote" | "givesNote";

export interface TaxonProse {
  nativeNote?: string;
  careNote?: string;
  givesNote?: string;
  /** The plant-specific propagation how-to (`propagation.note`). */
  propagationNote?: string;
  /** Wildlife only: the "what it is and why it matters" paragraph. */
  blurb?: string;
  /** Wildlife only: what its caterpillar looks like (`data/caterpillars.ts`). */
  caterpillar?: string;
  /** Pavement pioneers: the harsh place this plant shrugs off, here
   *  (`PioneerEntry.note`). Region-qualified like the rest — coyote brush on a
   *  Los Angeles freeway bank and on a Monterey building site are two
   *  sentences, and the qualified key is what keeps them apart. */
  pioneerNote?: string;
  /** Wildlife ties, keyed by the *other* end of the tie — a plant's entry keys
   *  its notes by `wildlifeId`, so one plant's ties live together. */
  supportNotes?: Record<string, string>;
  /** Look-alikes only: where the impostor is really from (`Lookalike.origin`).
   *  Keyed, like `blurb`, under the impostor's own scientific name — an
   *  impostor is a taxon like any other, and one that happens to be native
   *  somewhere we cover (common ivy, holly, Douglas-fir) simply has both kinds
   *  of writing under the one key. Nothing collides: a plant row never uses
   *  `blurb` or `origin`, and a look-alike never uses `givesNote`. */
  origin?: string;
  /** Look-alike ties, keyed by the *other* end of the tie — the impostor's id —
   *  exactly as `supportNotes` is, so one plant's mix-ups live together. */
  lookalikeNotes?: Record<string, { why?: string; tells?: TellApart[] }>;
  /** Native-alternatives only: what an ornamental is planted *for*
   *  (`Ornamental.role`), where it's from (`Ornamental.origin`) and its blurb.
   *  Kept under their own keys rather than reusing `origin`/`blurb`, because an
   *  ornamental can also be a look-alike (Norway maple, Callery pear) and the
   *  two write about it differently — one says how to tell it apart, the other
   *  what to grow instead. All keyed, like `blurb`, under the ornamental's
   *  scientific name. */
  altRole?: string;
  altOrigin?: string;
  altBlurb?: string;
  /** Alternative ties, keyed by the *native* plant's id — one ornamental's
   *  swaps live together, the same shape as `lookalikeNotes`. */
  alternativeNotes?: Record<string, { why?: string; edges?: SwapEdge[] }>;
  /** Most-wanted invasives only: how to know the plant (`Invasive.marks`).
   *  One list per taxon, whatever region it's wanted in. */
  marks?: Omit<InvasiveMark, "part">[];
  /** Most-wanted invasives only: how to get rid of it (`Invasive.removal`). */
  removal?: { steps: string[]; dispose: string; cue?: string };
}

export type ProseTable = Record<string, TaxonProse>;

// ---- Loading ----
// The overlay is **fetched, not bundled**. It is ~450 KB of French — about
// 130 KB gzipped, against an app that is ~330 KB gzipped in total — and an
// English reader must not pay for a language they will never see. So each
// locale is a dynamic `import()`, which Vite emits as its own chunk and only
// ever downloads for the reader who needs it.
//
// The getters below stay **synchronous**, which is what keeps this from leaking
// into every call site. That works because there is exactly one moment a page
// can appear — `route()` in `main.ts` — and it already `await`s. It awaits
// `loadProse()` before rendering, so by the time any getter runs the table for
// the reader's language is in memory. Boot and the language switcher both go
// through `route()`, so there is no second path to keep in sync.
//
// If a fetch fails (offline, first visit, a chunk that 404s after a deploy),
// the table stays absent and every getter falls back to the authored English —
// the same honest degradation as an untranslated row, and the page still says
// so. A missing translation is never a blank.
const LOADERS: Record<string, (() => Promise<{ default: ProseTable }>) | undefined> = {
  fr: () => import("../locales/prose.fr").then((m) => ({ default: m.PROSE_FR })),
};

const TABLES: Record<string, ProseTable | undefined> = {};
/** In-flight loads, so two routes in the same tick share one fetch. */
const PENDING = new Map<string, Promise<void>>();

/**
 * Make sure the reader's language has its prose in memory. Awaited once per
 * route; a no-op for English, and a no-op after the first successful load.
 */
export function loadProse(): Promise<void> {
  const lang = getLang();
  if (TABLES[lang]) return Promise.resolve();
  const load = LOADERS[lang];
  if (!load) return Promise.resolve();
  const pending = PENDING.get(lang);
  if (pending) return pending;
  const p = load()
    .then((m) => {
      TABLES[lang] = m.default;
    })
    .catch(() => {
      // Leave the table absent: every getter falls back to English, and the
      // page's own banner already tells the reader when that is happening.
    })
    .finally(() => {
      PENDING.delete(lang);
    });
  PENDING.set(lang, p);
  return p;
}

function table(): ProseTable | undefined {
  return TABLES[getLang()];
}

/**
 * The entry for one taxon, preferring the region-qualified key when the caller
 * knows which region's row it is rendering (see the note at the top of the file).
 */
function entry(latin: string | undefined, regionId?: string): TaxonProse | undefined {
  if (!latin) return undefined;
  const tbl = table();
  if (!tbl) return undefined;
  return (regionId ? tbl[`${latin}@${regionId}`] : undefined) ?? tbl[latin];
}

/** A plant's prose in the reader's language, or the authored English. */
export function prose(p: Plant, field: ProseField, regionId?: string): string {
  return entry(p.latin, regionId)?.[field] ?? p[field];
}

export function propagationNote(p: Plant, regionId?: string): string {
  return entry(p.latin, regionId)?.propagationNote ?? p.propagation.note;
}

export function wildlifeBlurb(w: Wildlife): string {
  return entry(w.latin ?? `#${w.id}`)?.blurb ?? w.blurb;
}

/** What an animal's caterpillar looks like and where on the plant it is. */
export function caterpillarText(w: Wildlife): string {
  return entry(w.latin ?? `#${w.id}`)?.caterpillar ?? CATERPILLARS[w.id]?.text ?? "";
}

// ---- Openings ----
//
// A card shows the *beginning* of the description its page carries, not a
// second, shorter description written by hand. A card that says the same thing
// in fewer words is a paragraph somebody translates, reviews and maintains
// forever — see CLAUDE.md, "Every word is short by default" — and it can drift
// out of step with the page it summarises. Taking the opening cannot.
//
// That makes it a writing rule as much as a function: a blurb opens with what
// the creature *is*, in one sentence that stands on its own, and the story
// follows in the sentences after it. `data/wildlife.ts` says so at the top.
//
// A very short opener ("The famous orange-and-black migrant.") takes the next
// sentence with it, so a card is never left as a fragment.
const LEAD_MIN_WORDS = 12;
const LEAD_MAX_WORDS = 34;

/** Abbreviations whose full stop doesn't end a sentence — `Argynnis spp.` and
 *  friends, in both languages. A lone capital covers an initial. */
const NOT_AN_END = /(?:\b(?:spp|ssp|subsp|var|cf|env|etc|approx|St|Ste|Mt|Dr|vs|e\.g|i\.e|U\.S)|\s[A-Z])\.$/;

const wordCount = (s: string): number => (s.trim() ? s.trim().split(/\s+/).length : 0);

/** Split prose into sentences, keeping each one's own punctuation. */
function sentences(text: string): string[] {
  const out: string[] = [];
  const stop = /[.!?…](?=["»”)]?(?:\s|$))/g;
  let start = 0;
  let m: RegExpExecArray | null;
  while ((m = stop.exec(text)) !== null) {
    const end = m.index + 1;
    const head = text.slice(start, end);
    if (NOT_AN_END.test(head)) continue;
    out.push(head.trim());
    start = end;
  }
  const tail = text.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

/** The opening of a paragraph: its first sentence, plus the second when the
 *  first is too short to carry a card on its own. */
export function lead(text: string): string {
  const parts = sentences(text);
  if (parts.length < 2) return text.trim();
  const first = parts[0];
  const pair = `${first} ${parts[1]}`;
  return wordCount(first) < LEAD_MIN_WORDS && wordCount(pair) <= LEAD_MAX_WORDS ? pair : first;
}

/** What an animal's card says: the opening of the blurb its page carries. */
export function wildlifeLead(w: Wildlife): string {
  return lead(wildlifeBlurb(w));
}

/** The plant-specific "why this animal cares about this plant" line. */
export function supportNote(plantLatin: string, link: SupportLink, regionId?: string): string {
  return entry(plantLatin, regionId)?.supportNotes?.[link.wildlifeId] ?? link.note;
}

// ---- Pavement pioneers ----
// One sentence per row, keyed under the plant's own scientific name and
// qualified by region, because the row *is* regional: the same birch is a
// building-site tree in Brittany and a moraine tree in the Alps.

/** The "harsh place it does this in" line, in the reader's language. */
export function pioneerNote(plantLatin: string, note: string, regionId?: string): string {
  return entry(plantLatin, regionId)?.pioneerNote ?? note;
}

/** Is any of the pioneer writing on this page still in the English it was
 *  authored in? Asked of the whole section at once, like its neighbours. */
export function pioneersUntranslated(
  items: { latin: string }[],
  regionId?: string,
): boolean {
  if (getLang() === "en" || !items.length) return false;
  return items.some((p) => entry(p.latin, regionId)?.pioneerNote === undefined);
}

// ---- Look-alikes ----
// The impostor's own two paragraphs are keyed under its scientific name; the
// tie's writing (why they're mixed up, and the tells) is keyed under the native
// plant, because that's the page it appears on and the direction it was written
// in. A locale that translates one and not the other is fine — every getter
// falls back to the authored English on its own.

export function lookalikeBlurb(l: Lookalike): string {
  return entry(l.latin)?.blurb ?? l.blurb;
}

export function lookalikeOrigin(l: Lookalike): string {
  return entry(l.latin)?.origin ?? l.origin;
}

export function lookalikeWhy(plantLatin: string, link: LookalikeLink, regionId?: string): string {
  return entry(plantLatin, regionId)?.lookalikeNotes?.[link.lookalikeId]?.why ?? link.why;
}

/** The tells in the reader's language — all of them or none, never a table
 *  half in each language, which would be harder to read than plain English. */
export function lookalikeTells(plantLatin: string, link: LookalikeLink, regionId?: string): TellApart[] {
  const translated = entry(plantLatin, regionId)?.lookalikeNotes?.[link.lookalikeId]?.tells;
  return translated?.length === link.tells.length ? translated : link.tells;
}

/**
 * Is any of the look-alike writing on this page still in the English it was
 * authored in? Asked of the whole section at once, the way `wildlifeUntranslated`
 * is: the reader needs to know the page mixes languages, not which paragraph.
 */
export function lookalikesUntranslated(
  plantLatin: string,
  items: { lookalike: Lookalike; link: LookalikeLink }[],
  regionId?: string,
): boolean {
  if (getLang() === "en" || !items.length) return false;
  const notes = entry(plantLatin, regionId)?.lookalikeNotes;
  return items.some(({ lookalike, link }) => {
    const tie = notes?.[link.lookalikeId];
    return (
      entry(lookalike.latin)?.blurb === undefined ||
      tie?.why === undefined ||
      tie?.tells?.length !== link.tells.length
    );
  });
}

// ---- Most-wanted invasives ----

/** How to know it, in the reader's language — all three marks or none, the
 *  same rule the tells follow. */
export function invasiveMarks(inv: Invasive): InvasiveMark[] {
  const translated = entry(inv.latin)?.marks;
  // Words from the translation, the part (and its icon) from the data, by
  // position — so the icons can't drift between languages.
  return translated?.length === inv.marks.length
    ? inv.marks.map((m, i) => ({ part: m.part, ...translated[i] }))
    : inv.marks;
}

/** How to get rid of it, in the reader's language — every step or none. */
export function invasiveRemoval(inv: Invasive): Pick<InvasiveRemoval, "steps" | "dispose"> {
  const translated = entry(inv.latin)?.removal;
  // The translation carries the words; which kind of step each is comes from
  // the data, by position, so the icons can't drift between languages.
  return translated?.steps.length === inv.removal.steps.length && translated.dispose
    ? {
        steps: inv.removal.steps.map((step, i) => ({ method: step.method, text: translated.steps[i] })),
        dispose: translated.dispose,
      }
    : inv.removal;
}

/** When to remove it — the cue beside the season strip, translated where a
 *  locale has written one. */
export function invasiveRemovalCue(inv: Invasive): string | null {
  const w = inv.removal.window;
  if (!w) return null;
  return entry(inv.latin)?.removal?.cue ?? w.cue;
}

/** Is any of these plants' writing still in the authored English? */
export function invasivesUntranslated(invasives: Invasive[]): boolean {
  if (getLang() === "en") return false;
  return invasives.some((inv) => {
    const e = entry(inv.latin);
    return e?.marks?.length !== inv.marks.length || e?.removal?.steps.length !== inv.removal.steps.length;
  });
}

// ---- Native alternatives ----
// The ornamental's own writing (role, origin, blurb) is keyed under its
// scientific name; each swap's writing (why, and the edge table) under the
// native plant's id, the way `alternativeNotes` stores it. Every getter falls
// back to the authored English on its own, so a locale can translate one half
// and not the other without leaving a blank.

export function alternativeRole(o: Ornamental): string {
  return entry(o.latin)?.altRole ?? o.role;
}

export function alternativeOrigin(o: Ornamental): string {
  return entry(o.latin)?.altOrigin ?? o.origin;
}

export function alternativeBlurb(o: Ornamental): string {
  return entry(o.latin)?.altBlurb ?? o.blurb;
}

export function alternativeWhy(ornamentalLatin: string, link: AlternativeLink): string {
  return entry(ornamentalLatin)?.alternativeNotes?.[link.plantId]?.why ?? link.why;
}

/** The edges in the reader's language — all of them or none, never a table half
 *  in each language. */
export function alternativeEdges(ornamentalLatin: string, link: AlternativeLink): SwapEdge[] {
  const translated = entry(ornamentalLatin)?.alternativeNotes?.[link.plantId]?.edges;
  return translated?.length === link.edges.length ? translated : link.edges;
}

/**
 * Is any of the native-alternatives writing on this page still in English?
 * Asked of the whole section at once, like `lookalikesUntranslated`.
 */
export function alternativesUntranslated(
  ornamentalLatin: string,
  links: AlternativeLink[],
): boolean {
  if (getLang() === "en" || !links.length) return false;
  const o = entry(ornamentalLatin);
  if (o?.altOrigin === undefined || o?.altBlurb === undefined) return true;
  const notes = o?.alternativeNotes;
  return links.some((link) => {
    const tie = notes?.[link.plantId];
    return tie?.why === undefined || (link.edges.length > 0 && tie?.edges?.length !== link.edges.length);
  });
}

/**
 * How much of a set of plants' prose exists in the reader's language. Used to
 * tell them, once per page rather than once per paragraph, that some of what
 * they're reading is still in English.
 */
export function proseCoverage(plants: Plant[], regionId?: string): { translated: number; total: number } {
  if (getLang() === "en") return { translated: plants.length, total: plants.length };
  return {
    translated: plants.filter((p) => entry(p.latin, regionId)?.givesNote !== undefined).length,
    total: plants.length,
  };
}

/** True when this one plant's paragraphs are still showing in English. */
export function isUntranslated(p: Plant, regionId?: string): boolean {
  return getLang() !== "en" && entry(p.latin, regionId)?.givesNote === undefined;
}

/**
 * The same question for the wildlife layer, asked of a whole page at once: is
 * any of this animal writing still in the English it was authored in? The
 * wildlife blurbs are one pool rather than one per region, so a page is either
 * telling the reader something they can read or it isn't — a count would be
 * precision nobody needs.
 */
export function wildlifeUntranslated(items: Wildlife[]): boolean {
  if (getLang() === "en") return false;
  const tbl = table();
  return items.some((w) => tbl?.[w.latin ?? `#${w.id}`]?.blurb === undefined);
}
