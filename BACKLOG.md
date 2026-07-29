# SoundLens Backlog

Last updated: 2026-07-30

## Validation Before Expansion

1. Test the four-state prototype with 3–5 embedded-DSP or audio-ML verification engineers.
2. Document one recent reference-versus-target workflow per participant.
3. Record time/cost consequences, trust objections, deployment and security constraints, buyer/owner, and willingness to trial.
4. Decide whether to continue, change the wedge, or stop before adding more analysis.

## Candidate Thin Slices

These are ordered hypotheses, not approved implementation work.

### 1. Level and dynamics evidence

- Outcome: review peak, RMS, crest factor, and clipping for the approved pair.
- Non-scope: automatic acceptance, arbitrary formulas, perceptual claims.
- Gate: customers say compatibility alone is insufficient and these metrics affect a real decision.

### 2. Waveform evidence

- Outcome: inspect backend-computed reference and target waveform evidence in Results.
- Non-scope: frontend bins, computed difference waveform, transient detection.
- Gate: users need time-local inspection.

### 3. Spectrum evidence

- Outcome: inspect backend FFT evidence with method disclosure.
- Non-scope: octave deltas, spectral similarity scores, audibility or causal claims.
- Gate: frequency-domain evidence is repeatedly requested.

### 4. Grounded findings

- Outcome: receive concise evidence-linked observations, interpretation, limitations, and next actions.
- Non-scope: invented values, pass/fail, cause, or audibility.
- Gate: multiple evidence types exist and manual synthesis is a demonstrated cost.

### 5. Engineer-selected ROI follow-up

- Outcome: approve one bounded follow-up over a selected time region.
- Non-scope: AI-selected regions or recursive autonomous work.

### 6. Verdict and report

- Outcome: record the engineer decision and export a backend-reconstructed investigation package.
- Non-scope: AI-owned decisions or persistent report library.

## Engineering Follow-ups

- Split the Results workspace component and stylesheet if its behavior expands beyond `E-01`.
- Add end-to-end browser coverage when the workflow stabilizes beyond prototype validation.
- Define deployment, retention, and security options only after customer discovery establishes requirements.
