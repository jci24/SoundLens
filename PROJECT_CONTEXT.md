# SoundLens Project Context

Last updated: 2026-07-31

## Product Direction

SoundLens is an AI-assisted audio-verification investigation product. The primary journey is:

```text
Question -> reference and target -> AI plan -> engineer approval
-> deterministic execution -> evidence review -> engineer decision
```

The application has pivoted away from a general-purpose multi-file analysis workspace. The four-state investigation workflow is now the only frontend product journey:

1. New investigation
2. Plan review
3. Running
4. Results

Embedded-DSP and audio-ML verification is the first validation wedge, not a permanent market commitment. The product hypothesis remains that engineers lose material time and confidence when context, comparison methods, evidence, limitations, and decisions are fragmented across scripts, specialist tools, files, and reports.

## North Star

SoundLens helps engineers answer whether a target audio output changed from a trusted reference, using a reviewable plan and evidence chain that never hides the limits of the measurement.

## Governing Rule

```text
LLM plans.
DSP backend computes.
Frontend renders.
LLM explains.
```

Consequences:

- AI may propose a bounded investigation plan but cannot define numerical truth.
- The backend owns measurements, methods, compatibility checks, provenance, and evidence IDs.
- The frontend renders backend evidence and never recomputes DSP results.
- AI cannot invent measurements, infer physical SPL without calibration, claim cause or audibility without supporting evidence, or decide acceptance.
- The engineer approves execution and remains the decision owner.

## Current MVP

The current session-scoped MVP supports:

- one engineering question
- exactly one reference WAV and one target WAV
- optional bounded product, build, firmware, test-condition, and acceptance-criterion context
- a backend-validated AI plan containing required `comparison_integrity` and optional question-dependent `level_dynamics`, `waveform`, and `spectrum`
- AI-owned evidence selection from the engineering question and bounded context
- engineer review of the selected sequence, methods, limitations, revision, and fingerprint before approval
- revision- and fingerprint-bound engineer approval
- cancellable SSE execution
- `E-01` compatibility evidence, optional `E-02` peak/RMS/crest-factor/clipping evidence, optional `E-03` backend-computed waveform envelopes, and optional `E-04` relative line spectra
- backend-generated deterministic observations plus a strictly validated, evidence-linked AI answer, ordered key findings, and next actions
- AI-curated primary evidence with every remaining evidence item preserved under All evidence and limitations always visible
- optional human agreement feedback on the AI assessment, separate from the session-scoped engineer verdict and note
- backend-reconstructed Markdown and PDF reports containing the full evidence and review package
- a prototype-led three-column Results workspace

Investigations and imported audio exist only in the temporary backend session. Backend restart clears them. Raw audio is not sent to the model.

## Validation Goal

Test the workflow with 3–5 embedded-DSP or audio-ML verification engineers using a recent reference-versus-target task. Validate:

- consequence and cost of the current workflow
- trust and review requirements
- data, deployment, security, and procurement constraints
- willingness to trial with their own files
- whether compatibility evidence is a useful starting point

Do not expand execution beyond validated deterministic methods merely to make the product appear broader.

The technical and intended AI-first MVP implementation is complete. Feature development is frozen until the human stand-in rehearsal and 3–5 target-engineer sessions identify repeated value or a validation-blocking defect. This does not mean the market hypothesis is validated.

## Explicit Non-Goals

- generic audio editing or music-production workflows
- a freeform dashboard or multi-file analysis workbench
- frontend-authored measurements
- automatic pass/fail from free-text criteria
- AI-generated cause, audibility, compliance, or physical-SPL conclusions
- persistent projects, report libraries, or autonomous recursive investigations
- speculative ML anomaly detection

## Strategic Risks

- The current evidence set may still be too narrow to demonstrate paid value.
- Grounded AI synthesis may not save enough review time to justify procurement.
- Temporary cloud-style handling may conflict with target customers' security constraints.
- The initial segment hypothesis may not survive direct interviews.
- A polished evidence interface can imply more scientific certainty than the current method supports.

## Key Documents

- [CURRENT_STATE.md](CURRENT_STATE.md)
- [ROADMAP.md](ROADMAP.md)
- [BACKLOG.md](BACKLOG.md)
- [AGENTS.md](AGENTS.md)
- [docs/architecture/domain-model.md](docs/architecture/domain-model.md)
- [docs/product/validation.md](docs/product/validation.md)
- [docs/frontend/README.md](docs/frontend/README.md)
- [docs/backend/README.md](docs/backend/README.md)
