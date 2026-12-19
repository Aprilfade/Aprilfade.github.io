# PCM26 v0.7 · Open research task review

Review date: 2026-12-20  
Scope: six open tasks in `pcm26/data/research-tasks.json`. This review converts generic placeholders into evidence-bounded next actions. It does not mark tasks complete, change evidence statuses, or create new technical findings.

## Prioritized verification queue

| Priority | Task | Current evidence boundary | Next verification action |
|---|---|---|---|
| P0 | VM stack slot / count | Partial; stack-slot referenced-object identity and wider type semantics remain unresolved. | Retrieve the full instruction tail from 0x6F7EFB onward; close the r9 pointer/type write and test whether the type-5 dereference branch and +0xA count write reference the same object. |
| P0 | Staff hire / fire | Core HireStaff, FireStaff and ManageContractEnding paths are verified; player-initiated termination entry point remains unresolved. | Trace backward from the three ManageContractEnding → FireStaff call sites to the user-facing GUI/script entry; distinguish manual termination from automatic contract expiry and record financial/news call order. |
| P1 | GUI / script data binding | GetThis/GetData/AddInterface paths are partially reconstructed; interface object lifecycle and native GUI extension feasibility remain open. | Trace AddInterface/SetInterface/GetNumInterface/RemoveInterface/GetDataFromInterface through component load/unload, including ownership and lifetime of interface and business-data objects; require runtime evidence before claiming native GUI extension. |
| P1 | Coach schema residuals | Core coach columns and ConvertToStaff writes are verified; coach selectors 0x805 and 0x806 remain unnamed. | Compare ConvertToStaff Join/Access uses with FireStaff's 0x806 state read; only name a field after independent schema or read/write evidence. |
| P2 | Method-table access pattern | Bounded negative: no explicit imul-by-12 consumer found in the scanned scope; this does not prove absence of a method table. | Search compiler-style LEA ×3 then ×4 address formation and +0xC pointer stepping; exclude discontinuous decode/data regions and retain the bounded-negative scope. |
| P2 | VM loader unknown chunk types | Loader structure and chunk types 0x02/0x20/0x30/0x40 are verified; unconfirmed chunk semantics remain out of scope. | Enumerate actual vOpenChunk requests and call sites; revisit 0x47EA98 only if a real read request or registration path is found. Do not infer semantics from a constant alone. |

Priority is a suggested research order, not a statement of technical certainty. P0 means it is closest to a user-visible or core-mod feasibility question; P1 concerns the native GUI/employee schema foundations; P2 is bounded follow-up work.

## Evidence governance

- All six tasks remain `open`; no task completion is inferred from writing a next-step description.
- Evidence statuses in `research-index.json` are unchanged.
- The next actions are phrased as verification work, not conclusions.
- Unknown selectors, pointer identities, call paths and object lifetimes remain explicitly unresolved until supported by direct evidence.

The task workbench reads these next-step descriptions from the authoritative task index. This update makes the next action visible where work is tracked without creating duplicate issue records.
