# SoundLens Roadmap

Last updated: 2026-07-30

## Current Milestone: Validate the Investigation Loop

Status: implementation complete; customer validation pending.

Shipped:

- prototype-led four-state frontend
- question plus reference/target entry
- AI-proposed, backend-validated `comparison_integrity` plan
- revision- and fingerprint-bound approval
- deterministic SSE execution and cancellation
- responsive `E-01` Results workspace
- retirement of the competing legacy frontend

Validation gate:

- test with 3–5 embedded-DSP or audio-ML verification engineers
- use a recent reference-versus-target task
- capture consequences, trust concerns, deployment constraints, security/procurement constraints, and trial intent
- decide whether the workflow and wedge deserve continued investment

## Next Capability Candidates

Only sequence these after the validation gate.

### Level and dynamics

Expose backend-owned peak, RMS, crest factor, and clipping evidence with fixed units, scope, methods, limitations, and A-minus-B convention.

### Time-domain evidence

Render backend-computed waveform bins for the approved scope. Do not compute difference waveforms or select transients automatically until methods are validated.

### Frequency-domain evidence

Render backend FFT evidence with method metadata and conservative tonal/harmonic findings. Do not claim audibility or cause.

### Grounded synthesis

Separate deterministic observations, bounded AI interpretation, limitations, and next actions. Reject unknown evidence IDs and unsupported numerical, causal, perceptual, physical-SPL, or pass/fail claims.

## Later Workflow Candidates

- one engineer-selected ROI follow-up
- engineer verdict and note
- backend-reconstructed investigation report
- persistent projects and evidence history
- runtime attachments and target-execution evidence

## Deferred Methods

The following remain deferred until their definitions, tolerances, and validation fixtures are approved:

- SNDR
- spectral correlation
- waveform-difference signals
- one-third-octave deltas
- automatic largest-deviation detection
- runtime-result parsing
- automatic acceptance or pass/fail

## Scale Direction

If direct validation confirms repeated campaign-scale work, preserve A/B as the inspectable evidence primitive and add reference-to-many, matched-pair, cohort, or condition-matrix orchestration above it. No scale feature may silently infer pairing, combine incompatible units, or hide unmatched inputs.
