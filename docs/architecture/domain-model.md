# Domain Model

Last updated: 2026-07-31

## Current Domain

The active product domain is one temporary audio-verification investigation.

### Imported Recording

- One WAV file in the current backend import session.
- Has a backend-owned recording ID, filename, byte size, content type, duration, sample rate, channel count, and signal identities.
- Filesystem paths remain backend-internal.

### Investigation Session

- One backend-owned, in-memory aggregate.
- Contains ID, revision, engineering question, optional bounded context, reference and target recording snapshots, status, validated plan, fingerprint, step states, public activity, evidence references, limitations, compact evidence/descriptors, grounded findings, and optional engineer review.
- Status is `draft`, `plan_ready`, `approved`, `running`, `awaiting_approval`, `completed`, `cancelled`, or `failed`.
- Replacing a referenced import invalidates the session. Backend restart clears it.

### Recording Pair

- Exactly one distinct reference recording and one target recording from the current import session.
- The pair order is explicit and is never inferred from filenames.

### Validated Investigation Plan

- Generated from the engineering question, optional context, and backend-resolved recording metadata.
- AI may propose bounded prose; the backend owns capability policy, required evidence, completion criteria, dependencies, cost, approval policy, and validation.
- The current plan contains required `comparison_integrity` and any backend-validated optional `level_dynamics`, `waveform`, and `spectrum` steps in fixed safe order.
- A fingerprint covers the validated plan. Approval and execution require the current revision and fingerprint.

### Investigation Step

- An ordered executable capability with state, declared evidence requirements, completion criteria, limitations, and public activity.
- Current capabilities are `comparison_integrity`, `level_dynamics`, `waveform`, and `spectrum`.

### Compatibility Evidence (`E-01`)

- A compact backend-owned result over sample-rate compatibility, matched full-duration scope, conservative channel alignment, calibration availability, limitations, and provenance.
- `complete` means the evidence item was produced. It does not mean acceptance, perceptual equivalence, compliance, or a pass.

### Evidence Reference

- A typed identifier connecting plan steps, activity, observations, and citations to backend evidence from the current run.
- Dense waveform and spectrum arrays remain in their feature evidence endpoints rather than being model-authored or copied into the investigation session.

### Grounded Findings

- Deterministic observed statements are derived from completed current-run evidence.
- AI selects one backend-allowlisted answer, up to three unique observation indexes in relevance order, and allowlisted next actions with current-run citations.
- The backend copies ranked finding text from deterministic observations and derives at most two primary evidence IDs from answer and finding citation order. No score or confidence exists in the contract.
- Unknown fields, indexes, types, or citations invalidate the whole synthesis. Generated measurements, causal or perceptual conclusions, physical-SPL, compliance, pass/fail, and verdict language are not representable.
- Model failure preserves all deterministic findings, exposes no primary-evidence claim, and adds an explicit limitation.

### Public Activity Event

- Records intent, action, status, evidence IDs, and limitations.
- Excludes prompts, hidden reasoning, raw audio, secrets, and unfiltered tool output.

### Engineer Review

- Optional session-scoped AI-assessment agreement: `Agree`, `Partially agree`, `Disagree`, or `Not reviewed`; partial agreement and disagreement require a bounded note.
- Independent `Accept`, `Needs investigation`, `Reject`, or `No decision` verdict plus a bounded optional reviewer note.
- AI cannot populate or infer this field.
- Missing review means `No decision`.
- Saving revalidates the revision and moves the investigation to `completed`.

## Invariants

1. The backend is the numerical source of truth.
2. Reference and target IDs must be distinct and resolve to supported current-session WAV recordings.
3. Plan approval and execution fail closed when revision or fingerprint is stale.
4. Raw audio is not provided to the model.
5. Every displayed measurement must resolve to current backend evidence.
6. Calibration limitations remain explicit; digital values are not physical SPL.
7. AI cannot assign acceptance or convert free-text criteria into automatic pass/fail.
8. A cancellation or other session revision change invalidates late executor updates, so stale work cannot overwrite the current session.

## Deferred Domain

- additional validated evidence capabilities
- engineer-selected ROI follow-up
- persistent review and report library
- persistent project, campaign, run, recipe, and result-set aggregates

If campaign-scale work is validated, A/B remains the atomic inspectable comparison beneath reference-to-many, matched-pair, cohort, or condition-matrix workflows.
