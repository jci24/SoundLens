# SoundLens Reusable-Verification Facilitator Guide

Last updated: 2026-07-31

## Purpose

Test whether SoundLens should evolve from one session-scoped investigation into a continuous audio-verification workflow before implementing persistence. Establish recent repeated work first, test the current credible MVP second, then expose three non-functional concepts.

The session does not validate a feature because somebody likes it. Count observable recent work, consequences, ownership, constraints, and concrete trial commitment.

## Participants

Target five sessions:

- at least three hands-on embedded-DSP or audio-ML verification engineers
- one verification or tooling lead where possible
- one product-development manager, platform owner, or R&D manager where possible

Use three sessions as the minimum checkpoint. Review the evidence after sessions 3 and 5.

## Preparation

- Use non-sensitive WAV files approved by the participant.
- Confirm the current MVP can complete Question → plan → run → results → verdict/export.
- Open the three concept screens in `coval-concept/`.
- Prepare the interview-notes template in a private workspace.
- Do not record names, company names, confidential filenames, recordings, or sensitive details in the repository.
- Do not mention Coval or reusable recipes before recent-work discovery is complete.
- Remind the participant that the concept screens are non-functional and do not represent shipped features.

## 45-Minute Protocol

### 0:00–0:15 — Most recent reference-versus-target workflow

Start with observable work:

1. “Tell me about the most recent time you compared a known reference with a new build or target.”
2. “What changed, and what engineering decision depended on the result?”
3. “Please walk me through each step and artifact, from receiving the files to communicating the decision.”
4. “Which of those checks had you performed before? What did you reuse, and what did you recreate?”
5. “Who selected the golden reference? How could another engineer verify its identity and validity?”
6. “When settings, methods, or the reference change, who approves the change?”
7. “What did the work cost in active time, elapsed time, rework, or release risk?”

Probe for a second recent example only when needed to establish repetition. Avoid “Would you use…?” questions in this section.

### 0:15–0:30 — Current SoundLens MVP task

Give the participant one engineering question and a reference/target pair. Ask them to complete the workflow without coaching unless they are blocked.

Observe:

- whether the AI-selected evidence plan matches their intended checks
- whether the AI-selected capabilities match their intended evidence
- whether they revise the question or context to correct the plan
- whether they understand that deterministic tools produce measurements
- whether they distinguish observed evidence from AI interpretation
- whether the concise answer and key-finding order help or distort their review
- which AI-assessment agreement they choose and why
- whether methods, scope, provenance, and limitations are visible enough
- whether they understand that the engineer owns the verdict
- whether export would support review or handoff
- whether session-only behavior would block their real workflow

Do not defend the interface. Ask “What did you expect?” when behavior surprises them.

### 0:30–0:40 — Concept test

Say:

> “The next three screens are concepts only. They are not implemented and contain no measured results. Please tell me what you believe each would do before I explain it.”

Show:

1. **Save as Verification Recipe**
2. **Rerun Recipe**
3. **Run History**

For each screen ask:

- “What do you think this would preserve or change?”
- “Where, if anywhere, would this have helped in the recent example?”
- “Is that material value or mainly convenience?”
- “What could make this unsafe or untrustworthy?”

After all three ask:

- “Which single concept is most valuable?”
- “Which combination is most valuable?”
- “What must remain fixed between runs, and what must be editable?”
- “Who owns the recipe, reference, and changes?”
- “What would promoting a reviewed failure into a regression suite need to preserve?”

Do not reveal the Coval analogy during the concept test.

### 0:40–0:45 — Ownership, security, procurement, and pilot

Ask:

1. “Who would champion, approve, buy, deploy, and block this?”
2. “Where would files, references, recipes, evidence, and reports be allowed to live?”
3. “What security review, procurement step, or deployment model is mandatory?”
4. “Would a third-party tool be acceptable under those conditions?”
5. “Would your organization trial this workflow with another real build or target? What concrete next step can we schedule?”

Distinguish interest from commitment. A concrete next step names an owner and an action such as providing approved data, booking a trial, involving a sponsor, or starting a security review.

## Internal Dry Run

Before the first participant:

- run the protocol with one facilitator and one stand-in participant
- time each section; stop at 15/30/40/45 minutes
- remove leading questions or feature explanations from recent-work discovery
- verify every notes field can capture an observable example, constraint, owner, or commitment
- confirm all three concepts say “Concept only · Not implemented”
- confirm no concept contains a measured value, performance claim, pass/fail rule, or fictional AI conclusion
- check the current MVP and concepts at desktop and below 900 px
- ask the stand-in to identify who plans, who computes, who interprets, and who decides

Record only the dry-run date, duration, deviations, and material corrections in the repository.

Time the current SoundLens task and compare it only with the participant's reported active time for the recent workflow. Treat this as directional validation evidence, not a controlled productivity benchmark.

The current package audit is recorded in [coval-validation-package-audit.md](coval-validation-package-audit.md).

## Decision Review

After sessions 3 and 5, populate a simple evidence table with one anonymized row per participant and one column per decision-gate condition. Count a condition only when the notes contain a concrete example or explicit constraint.

Advance to one versioned Verification Recipe rerun against one new target only when every threshold in `docs/product/validation.md` passes. Otherwise retain the single-investigation MVP and prioritize the repeated pain actually observed.

## Data Handling

- Keep names, companies, recordings, raw notes, and recordings of sessions outside the repository.
- Commit only anonymized synthesis, decision counts, product decisions, and non-confidential follow-up.
- Do not upload participant audio to third-party services without explicit organizational approval.
