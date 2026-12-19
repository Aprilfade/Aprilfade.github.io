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


## Canonical sources and derived views (v0.5)

| Dataset | Authority and update rule |
|---|---|
| research-index.json | Canonical record identity, evidence status, summary and boundary. Update alongside the static detail page. |
| function-index.json | Canonical function-specific claims; each claim cites a research record and cannot exceed its verified status. |
| database-field-index.json | Canonical field-specific claims, subject to the same evidence constraint. |
| research-graph.json | Explicitly curated relationship claims; endpoints and supporting records must resolve. |
| function-field-links.json | Curated cross-reference claims, not inferred from keyword overlap. |
| evidence-review.json | Selected read-only projection of the three canonical indexes; not an independent evidence source or an exhaustive inventory. |
| research-tasks.json | Curated work queue; sourceStatus, description and Phase metadata mirror the source record. Task status is independent. |
| research-history.json | Snapshot of repository file revisions; not a log of automatically verified technical findings. |
| Browser task backup | User-local work state and activity only; never an authoritative research dataset. |

### Maintenance order

1. Inspect the underlying research evidence and update the canonical research record and static detail page together; the research note and the canonical record are the source of technical truth.
2. Update affected function and database-field claims only where directly supported by the research record. Update curated graph and function-field edges manually only when the source explicitly proves the relationship; never generate technical edges from keywords, topic overlap, or page links.
3. Refresh the affected `evidence-review.json` read-only projection and task `recordId`/source metadata. Preserve independent task workflow state; these projections are not independent evidence sources.
4. Refresh `research-history.json` from actual repository commits only. Never fabricate a revision or classify a presentation-only change as a technical discovery.
5. Run `node tests/data-integrity.cjs`, `node tests/data-integrity-fixtures.cjs`, and the specialized graph/function-field/revision audit tests; require Site Quality, Chromium, Lighthouse, Pages deployment, and live Pages smoke before merge.

Review entries use stable source identities: `record:<record ID>`, `function:<function ID>` and `field:<field ID>`. The review label and summary for a field are projections of its table/column identity and display label respectively. The review queue is deliberately selective; omission does not imply rejection or lack of evidence.

### Version boundaries

The index schema version and the local task backup schema version are separate contracts. The workbench exports backup version 2 and accepts versions 1 and 2 plus legacy unversioned backups. Unknown versions are rejected before mutation. No backup may change canonical evidence status. Future incompatible changes require an explicit migration or a clear rejection, not silent data loss.

### Validation limitations

CI detects structural and selected cross-dataset inconsistencies; it cannot prove that a technical claim is true or that a revision is a new discovery. Human evidence review remains required. History is a snapshot and may lag subsequent commits until refreshed. No automatic evidence promotion is permitted.


## Evidence traceability view (v0.6)

The read-only view at `/pcm26/traceability/` groups downstream references by the exact canonical research record ID:

- Function and field entries match their `record` property.
- Graph relationships match their `record` property.
- Follow-up tasks match their `recordId` property.
- Every displayed hop retains and shows the source record ID.
- Missing references are described as not currently registered; they are not treated as proof that a relationship does not exist.
- Task status shown from the static task catalogue is a default value only; user-edited task state remains in browser-local workbench storage.

The view must not infer relationships from keyword overlap or topic similarity. The integrity and browser tests validate source resolution, stable links, search, and filters.


## Evidence graph edge integrity rules (v0.6)

Each relationship edge must provide non-empty `id`, `from`, `to`, `type`, `label`, `record`, `status`, and `note` fields.

- `from` and `to` must resolve to distinct entity IDs in `entities`.
- `type` must be a lowercase kebab-case slug (for example, `foreign-key` or `data-copy`).
- Positive relationship claims use only `verified` or `partial` status.
- A `verified` edge requires a `verified` source record.
- A `partial` edge may cite a `verified` or `partial` source record.
- A `bounded-negative` record cannot support a positive graph edge; a `handoff` / checkpoint is never technical evidence.
- The task workbench's copied edge references must continue to match the canonical edge's source record and evidence status.

These rules validate the direction and provenance of explicitly curated edges. They do not infer edges, require every pair of entities to be connected, or interpret a missing edge as a negative finding.


## Function ↔ field coverage report (v0.6)

The read-only report at `/pcm26/cross-references/` renders each canonical `function-field-links.json` edge from both directions:

- Each registered edge links to its function anchor, field anchor, and supporting research record.
- The function catalogue exposes its registered field references; the field catalogue exposes its registered function references through the same edge IDs.
- Functions and fields with no edge in the canonical relationship list appear in a separate “尚无已登记关系” coverage list.
- Unregistered means only that the current evidence index contains no explicit edge. It is not a claim that the real technical relationship does not exist.
- The report validates that every registered edge resolves to a function, a field, and a source research record. CI remains responsible for rejecting dangling references and invalid provenance before merge.


## Evidence review of graph relationships (v0.6)

The read-only evidence review page now includes curated graph relationships in addition to research records, functions, and database fields. Each relationship entry is resolved against `research-graph.json`, its supporting source record in `research-index.json`, and the graph entity labels. The “待闭环优先” filter includes both `partial` and `bounded-negative` states; it does not alter status or imply review completion.


## Research revision diff audit (v0.6)

The revision history page provides an on-demand comparison for each GitHub commit:

- It fetches the commit's changed-file manifest and parent commit from the public GitHub API only after the user requests a comparison.
- For changed structured JSON indexes under `pcm26/data/`, it compares the parent and current raw JSON snapshots recursively and displays changed field paths, including array indices.
- It reports whether the derived `evidence-review.json` projection was touched in the same commit when structured indexes changed.
- The same-commit check is a file-manifest observation, not proof of semantic synchronization. CI data-integrity checks remain authoritative for reference and evidence constraints.
- A commit that changes only a static research detail page and no structured JSON index is explicitly reported as having no structured index field changes; it must not be misrepresented as a technical finding change.
- No history or source file is rewritten by the comparison UI. API/rate-limit errors leave the original GitHub commit link available.
