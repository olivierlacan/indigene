# What a region's caterpillars look like, and when — one snapshot per region

`cd app && npm run caterpillars -- --region <id>` asks, for every butterfly and
moth the region's plants raise (each `host` tie in `app/src/data/wildlife.ts`):

| Question | Asked of | Kept as |
|---|---|---|
| **When is the caterpillar out here?** | iNaturalist: research-grade sightings inside the region's box, annotated *Life Stage: Larva*, counted by month | `months`, `total` |
| **What does it look like?** | the same sightings' photographs, reusable licences only (CC0, CC BY, BY-SA, BY-NC, BY-NC-SA), most-faved first | `candidates` — a shortlist, never a choice |
| **Is it recorded on this plant?** | GloBI, for the insect on the plant's species and then its genus, with the studies behind each record | `ties[].globiSpecies`, `ties[].globiGenus` |

A group ("Grass skippers & wood nymphs") is asked as its `members`, and only the
members with a larva sighting in the region are kept.

## What ships, and what doesn't

- **Months** ship in `app/src/data/caterpillar-seasons.json` only for an animal
  with at least 30 larva sightings in the region (`MIN_SEASON_RECORDS` in
  `app/src/lib/caterpillar-season.ts`). The life-stage tag is an observer's, and
  some are wrong: the first Pacific Northwest shortlist held adults on flowers
  and a robin. At a dozen sightings the mistakes decide the answer.
- **Photographs** ship in `app/src/data/caterpillar-photos.json` only once a
  person has looked at the shortlist and written the sighting's id into
  [`picks.json`](picks.json). `npm run caterpillars -- --region <id> --apply`
  re-reads each pick from iNaturalist and refuses one that is not research
  grade, not annotated as a larva, or not reusably licensed. No pick, no
  photograph: the row keeps its drawing.
- **Descriptions** are written by hand in `app/src/data/caterpillars.ts`, each
  with the source it was read from.
- **GloBI's answer changes nothing by itself.** A tie GloBI records on neither
  the species nor the genus is listed below for a person to read again.

`--offline` rebuilds the months from the snapshot on disk, without the network.

## Pacific Northwest, 2026-12-07

25 animals, 64 host ties. 12 animals have a season to show; 22 have a picked
photograph. Two groups have none: every "larva" photograph offered for the
grass skippers was an adult, and the acmon blue's were taken through a hand
lens.

Ties GloBI records at neither the species nor the genus:

| Plant | Animal | The tie's own source |
|---|---|---|
| *Rubus parviflorus* | echo azure | Washington Butterfly Association; BAMONA |
| *Sidalcea campestris* | painted lady | USDA Plant Guide; BAMONA |
| *Eriophyllum lanatum* | painted lady | cites GloBI's iNaturalist records, which GloBI no longer returns |
| *Symphoricarpos albus* | variable checkerspot | cites HOSTS through GloBI, which GloBI does not return |
