# PCM26 Research Index Schema

Canonical machine-readable index: `pcm26/data/research-index.json`

## Top-level fields

- `schemaVersion`: schema version string.
- `title`: human-readable dataset title.
- `updatedAt`: ISO date (YYYY-MM-DD).
- `evidencePolicy`: descriptions of the supported evidence states.
- `records`: array of research records.

## Record fields

| Field | Type | Meaning |
|---|---|---|
| id | string | Stable unique slug; do not reuse after removal |
| phase | integer[] | Related Phase numbers; empty for cross-phase topics |
| title | string | Record title |
| category | string[] | One or more of database, staff, vm, gui, checkpoint |
| status | enum | verified, bounded-negative, partial, handoff |
| summary | string | Short public summary |
| evidence | string | Explicitly supported evidence |
| boundary | string | Unresolved questions and limitations |
| keywords | string[] | Searchable technical terms |
| topics | string[] | Related detail page slugs |
| kind | enum | research or checkpoint |

## Integrity rules

1. Every `id` must be unique.
2. Every category and topic must use a known slug.
3. `kind=checkpoint` must use `status=handoff`; handoff records are not research achievements.
4. `status=bounded-negative` must state the bounded scan scope and must not claim the target mechanism does not exist.
5. `status=partial` must identify unresolved boundaries.
6. A record with no Phase number is a cross-phase topic, not an invented Phase.
7. Evidence text must not turn a located function entry into a claim that a feature is implemented.
8. Keep the static HTML archive readable and indexable; this JSON is a structured companion index, not a client-side rendering dependency.

## Updating records

Update the JSON and the corresponding static HTML record in the same pull request. Keep the rendered page static so search engines and no-JavaScript visitors can read the core content. Chromium smoke tests validate record count, IDs, status values, and topic references.


## Evidence graph

The graph is stored in `pcm26/data/research-graph.json` and rendered at `/pcm26/graph/`.

- `entities` use stable IDs and identify database tables, script resources, VM components, GUI data, and game functions.
- `relationships` require `from`, `to`, a relation type, evidence status, a stable research record ID, and a note.
- Both endpoints and the cited research record must resolve.
- Only explicitly evidenced relationships may be added. Topic similarity or keyword co-occurrence is not sufficient.
- `verified` means the stated relationship is directly supported; `partial` preserves unresolved semantics or lifecycle details.


## Database field index

The field catalog is stored in `pcm26/data/database-field-index.json` and rendered at `/pcm26/fields/`.

Each field entry includes a stable field ID, table, column, display label, value-type description, evidence status, supporting research record ID, evidence note, and explicit boundary. Every record reference must resolve against `research-index.json`. Do not infer foreign-key targets, encoded representations, or enum values unless directly supported by research evidence.


## Unified search

The PCM26 archive homepage loads the three static indexes in parallel: research records, function/API entries, and database fields. Search matches IDs, titles, summaries, evidence, boundaries, Phase references, categories, and technical keywords. Type and evidence-status filters are applied client-side after all indexes load. The static HTML archive remains usable if the JSON indexes fail to load; the unified search reports the loading error rather than silently returning incomplete results.


## Function ↔ database field cross references

Cross references are stored in `pcm26/data/function-field-links.json`. Each edge must resolve a function ID in `function-index.json`, a field ID in `database-field-index.json`, and a supporting research record ID in `research-index.json`. Only directly supported relationships are currently published. The function and field pages render reciprocal deep links; archive-wide search links to stable record anchors where available. An absent edge is not evidence that no relationship exists.
