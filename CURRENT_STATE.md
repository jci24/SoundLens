# Current State

Last updated: 2026-07-31

## Shipped User Journey

SoundLens now has one frontend workflow:

```text
New investigation -> Plan review -> Running -> Results
```

Opening `/` restores the current backend-owned investigation and routes by status:

- no session: `/investigations/new`
- `draft`, `plan_ready`, `cancelled`, or `failed`: `/investigations/current/plan`
- `approved` or `running`: `/investigations/current/run`
- `awaiting_approval` or `completed`: `/investigations/current/review`

Legacy `/import`, `/setup`, `/analysis`, and `/evidence` URLs redirect into this workflow. The old sidebar, breadcrumbs, general analysis workspace, evidence workbench, playback, A/B assignment, report dialog, and Sona/Copilot frontend have been retired.

## Current Capability

An engineer can:

- enter a required engineering question
- upload one reference WAV and one target WAV
- add optional bounded context
- restore the current temporary investigation
- request or restore a bounded AI-proposed plan
- review the level/dynamics, waveform, and spectrum steps selected by AI for the engineering question
- change investigation scope by editing the question or context and letting AI prepare a new plan
- inspect the backend-owned method, evidence requirement, completion criteria, limitations, revision, and fingerprint
- explicitly approve the exact plan revision and fingerprint
- observe deterministic execution and public activity over SSE
- see settled-step progress that counts completed and explicitly skipped plan steps without treating AI synthesis as another evidence item
- cancel an active run
- review real `E-01` comparison-integrity, optional `E-02` level/dynamics, optional `E-03` waveform, and optional `E-04` spectrum evidence
- review a concise backend-rendered AI answer, question-ranked deterministic key findings, and bounded next actions whose citations resolve to current-run evidence
- see at most two cited primary evidence cards expanded first while every remaining produced item stays available under All evidence
- keep limitations visible without opening another disclosure
- record optional agreement feedback about the AI assessment independently of the verdict
- navigate to current evidence from evidence citations
- record `Accept`, `Needs investigation`, `Reject`, or `No decision` with an optional reviewer note
- export the current backend evidence package as Markdown or PDF before or after recording a verdict

The Results workspace has three responsive regions:

- left: question, recording identities, executed scope, and evidence index
- centre: concise answer, ranked deterministic findings, primary evidence, and all remaining backend-computed evidence
- right: permanently visible limitations, next actions, AI-assessment feedback, engineer verdict/export, and activity

Capabilities not produced in the current run are described as absent. The UI does not show disabled fictional charts, metrics, verdicts, or exports.

## Backend Session Model

The backend owns one in-memory `InvestigationSession` with:

- ID and monotonically increasing revision
- question and optional context
- resolved reference and target recording snapshots
- status
- validated plan and fingerprint
- approval state
- step states and public activity
- evidence references, limitations, compact evidence descriptors, grounded findings, and optional engineer review

Replacing imported recordings invalidates an investigation that references them. Restarting the backend clears imported files and the investigation.

## Current Evidence

`comparison_integrity` is mandatory and produces `E-01` with:

- decoded sample-rate compatibility
- matched full-duration scope
- conservative channel alignment
- calibration availability
- explicit limitations
- current-session provenance

Completion means that evidence is available for review. It does not mean the target passed, met a free-text criterion, sounds better, or is perceptually equivalent.

`level_dynamics` is optional and produces `E-02` with aligned peak amplitude, RMS amplitude, crest factor, and clipping sample counts. Units remain normalized full scale, ratio, and samples; differences use the backend-owned compare-A-minus-compare-B convention.

`waveform` is optional and produces `E-03`. The session stores only the approved 1,200-bin full-duration descriptor, aligned signal IDs, method, limitations, and provenance. The Results view restores exact min/max arrays from the existing backend waveform endpoint and maps them into a keyboard-focusable SVG overlay; it does not recompute DSP bins.

`spectrum` is optional and produces `E-04`. The backend requests a 4,096-sample rectangular-window FFT and 2,049 one-sided relative-dB lines, records the actual FFT length and resolution, and explicitly limits shorter signals. The session stores aligned signal references, method metadata, bounded detector findings, limitations, and provenance—not dense points. The Results view restores points from the existing spectrum endpoint and renders a logarithmic-frequency overlay without audibility, physical-SPL, or causal claims.

After deterministic execution, the backend creates observed statements directly from current evidence. A dedicated model receives only the question, indexed compact observations, method disclosures, evidence IDs, and limitations. It selects one closed answer type, orders up to three existing observation indexes, and selects closed next-action types. The backend renders the answer, copies key-finding text exactly from deterministic observations, and derives at most two primary evidence IDs from validated citations without scores or confidence. Unknown fields, indexes, types, or citations invalidate the whole synthesis. Invented measurements, causal or perceptual conclusions, SPL or compliance claims, pass/fail language, and verdicts remain structurally unavailable. Invalid or unavailable synthesis preserves every deterministic observation and adds an explicit limitation without making a relevance claim. A successful run stops at `awaiting_approval`.

The engineer may optionally label the AI assessment `Agree`, `Partially agree`, `Disagree`, or `Not reviewed`; partial agreement and disagreement require a bounded note. That feedback remains separate from the session-only verdict and reviewer note. Saving revalidates the revision and moves the investigation to `completed`; AI never populates either human field. Markdown and PDF exports reconstruct the answer, all evidence, methods, limitations, activity, both review layers, decision, and provenance from backend-owned contracts. Missing review is labelled `No decision` and `Not reviewed`.

## Safety Boundary

- Raw audio is not sent to the plan model.
- Planning AI receives only the question, bounded context, and backend-resolved metadata. Synthesis AI receives compact structured evidence, methods, and limitations.
- Capability policy, plan validation, fingerprints, approval, execution, measurements, and evidence IDs remain backend-owned.
- The generated plan is immutable. The frontend cannot add or remove evidence capabilities after planning.
- Stale approval and execution requests fail closed.
- Activity contains public intent, action, state, evidence IDs, and limitations; it excludes hidden reasoning.
- The frontend does not recompute WAV metadata or compatibility.

## Validation Status

Automated route, restoration, workflow-state, stale-approval, execution, cancellation, late-update rejection, optional-step failure, evidence rendering, citation-focus, and accessibility behavior is covered. The running UI distinguishes deterministic execution from AI-synthesis preparation and describes whether cancellation retained partial evidence.

A repository planning-eval dataset covers focused level, transient, and tonal questions; broad comparison; ambiguous acceptance; runtime-only requests; prompt injection; and prohibited causal/perceptual requests. It can be run against a configured local backend with `node scripts/investigation-evals/run-investigation-plan-evals.mjs`.

The credible technical MVP and intended AI-first Results experience are implementation-complete. Market validation is not complete. Feature development is frozen pending one human stand-in rehearsal and 3–5 target-engineer sessions with recent real reference-target work.

## Known Limitations

- No persistent investigations or history
- No ROI follow-up
- No durable engineer verdict after backend restart
- No persistent report library after backend restart (downloaded reports remain usable)
- No runtime attachment or deployment-log parsing
