// What each caterpillar looks like, and where on the plant it is.
//
// One paragraph per animal, keyed by its id in `data/wildlife.ts`. The first
// sentence is the look and stands on its own — a plant's page shows only that
// (`lead()` in `lib/prose.ts`); the animal's page shows the paragraph.
//
// **Only what a source says.** Every sentence here was read on the page its
// `basis` names; where no source described the caterpillar (West Coast lady,
// the buckwheat blues), the paragraph says how it lives and leaves the look to
// the photograph. Months are not written here: the page counts them from
// iNaturalist (`data/caterpillar-seasons.json`).
//
// Not every host animal has a row. The hummingbird clearwing is left out of
// the Pacific Northwest on purpose — see `data/sources/caterpillars/README.md`.
//
// Sources: Miller & Hammond 2003, *Lepidoptera of the Pacific Northwest:
// Caterpillars and Adults* (USDA Forest Service FHTET-2003-03, public domain);
// Butterflies and Moths of North America; Pacific Northwest Moths; and the
// papers and extension pages named on each row.

export interface CaterpillarText {
  text: string;
  basis: string;
}

export const CATERPILLARS: Record<string, CaterpillarText> = {
  "echo-azure": {
    text: "White, with each segment slightly swollen, and found on flower buds rather than leaves. It eats the buds and opening flowers, often with ants in attendance.",
    basis: "Miller & Hammond 2003; BAMONA, which infers the habits from other azures.",
  },
  "painted-lady": {
    text: "Black and spiny, with small white spots and orange at the base of each spine. It lives and feeds inside a nest of silk on the leaf.",
    basis: "Miller & Hammond 2003; BAMONA; UC IPM.",
  },
  "west-coast-lady": {
    text: "Lives and feeds inside a nest of silk on a mallow leaf, so the nest is the thing to look for. Eggs are laid one at a time on the leaf's upper side.",
    basis: "BAMONA.",
  },
  "gray-hairstreak": {
    text: "Light green to pinkish brown with pale slanting dashes, and usually the color of what it is eating. Young ones eat flowers and fruits; older ones may move to leaves.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
  "grass-skippers": {
    text: "The common wood-nymph's caterpillar is light green and finely hairy, with a yellow line along each side. Both it and the woodland skipper's hatch in late summer and wait in the grass until spring to feed.",
    basis: "Miller & Hammond 2003 (common wood-nymph); BAMONA.",
  },
  "clodius-parnassian": {
    text: "Black, with a single row of yellow spots along each side of the back. It feeds at night at the base of the plant, so it is seldom seen.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
  "propertius-duskywing": {
    text: "Pale green with white speckles, a faint yellow line along each side, and a brown head with tan patches. Full-grown caterpillars sit out the winter before they pupate.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
  "polyphemus-moth": {
    text: "Bright green and fat, with red-based bristles and a slanted black-and-silver streak near the tail. It feeds alone, eats a whole leaf, then cuts the stalk so it drops; the cocoon hangs from a twig all winter.",
    basis: "Miller & Hammond 2003; Pacific Northwest Moths; BAMONA.",
  },
  "western-tiger-swallowtail": {
    text: "Yellow-green, with a swollen front end that carries a false eye on each side: a black ring around a blue spot. It rests on a mat of silk inside a curled leaf.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
  "lorquins-admiral": {
    text: "Humped and blotched with white, with one large orange hump and a pair of spiny horns behind the head. Half-grown, it spends the winter in a rolled leaf.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
  "mourning-cloak": {
    text: "Black and spiny, with fine white dots and a row of red-orange spots down the back, up to two inches long. They feed together in a web and can strip one branch; the spines can irritate skin.",
    basis: "Miller & Hammond 2003; UC IPM; BAMONA.",
  },
  "pale-swallowtail": {
    text: "Green with a blue tone underneath, and a broad black band edged in yellow behind its swollen, eye-spotted front end. It rests on a mat of silk inside a curled leaf.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
  "ceanothus-silkmoth": {
    text: "Large and green, with rows of knobby spines: yellow or orange near the head, white along the body. It spins its cocoon on an outer twig of the plant it fed on.",
    basis: "Miller & Hammond 2003; Pacific Northwest Moths; BAMONA.",
  },
  "variable-checkerspot": {
    text: "Mottled black and white, with three rows of short black spines set on orange. They feed together in a silk nest, and half-grown ones winter under rocks or leaf litter.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
  "red-admiral": {
    text: "Black with white speckles, black spines and a broken yellow line along each side. Young ones live in a folded nettle leaf, older ones in several leaves tied with silk.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
  monarch: {
    text: "Ringed in black, white and yellow, with a pair of long black filaments at each end. Eggs are laid singly under milkweed leaves, and the caterpillar eats leaves and flowers.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
  "american-lady": {
    text: "Black with red and white spots, branched black spines, and black-and-yellow stripes between segments. It lives alone in a nest of leaves, and often the flower head, tied with silk.",
    basis: "Mass Audubon Butterfly Atlas; BAMONA.",
  },
  "pine-white": {
    text: "Dark velvet green with a cream-white line along each side. It lives high in the canopy, and lowers itself on silk to pupate at the foot of the tree.",
    basis: "Miller & Hammond 2003; WSU Extension; BAMONA.",
  },
  "greater-fritillaries": {
    text: "Black to dark gray and spiny, up to 45 mm long. It hatches in autumn, eats nothing until spring, then feeds on violet leaves; full grown, it ties leaves into a tent to pupate in.",
    basis: "James 2008; Miller & Hammond 2003; BAMONA.",
  },
  "mosses-elfin": {
    text: "Red or yellow, on stonecrop. Young ones bore into the fleshy leaves and older ones move up to the flowers, sometimes with ants in attendance.",
    basis: "US Fish & Wildlife Service and BC Conservation Data Centre, both describing the California subspecies; BAMONA.",
  },
  "buckwheat-butterflies": {
    text: "Found on buckwheat flowers and developing seeds, usually with ants tending them. In Washington, three kinds of ant were recorded doing so.",
    basis: "BAMONA; Peterson 1993.",
  },
  "california-tortoiseshell": {
    text: "Black with two pale yellow stripes down the back, short white hairs and yellow-orange spines. Young ones feed together, and in some years they strip whole stands of ceanothus.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
  "white-lined-sphinx": {
    text: "Up to three inches long with a horn at the tail, in black, yellow or green with yellow lines. Most often noticed full grown, crossing open ground to burrow and pupate.",
    basis: "Pacific Northwest Moths; University of Wisconsin Extension; BAMONA.",
  },
  "anise-swallowtail": {
    text: "Young ones are black and white, like a bird dropping; older ones are green with black bands dotted orange. Young caterpillars eat leaves and older ones eat flowers.",
    basis: "Miller & Hammond 2003; BAMONA.",
  },
};
