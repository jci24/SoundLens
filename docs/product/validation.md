# Product Validation

Last updated: 2026-07-31

## Current Validation Hypothesis

The current cross-domain hypothesis is that acoustic product-development engineers repeatedly need to establish whether measurements are comparable, determine what changed and whether it matters, and preserve a reviewable chain from test context and processing decisions to observations and conclusions.

That investigation state may be fragmented across files, specialist tools, scripts, and reports. We do not yet know whether this creates a severe and commercially important problem, which workflow step dominates, or whether one shared product can serve automotive NVH, appliances, electroacoustics, hearing devices, and consultancies.

## Credible-MVP Trial Gate

The validation-ready build is a session-scoped reference-versus-target workflow, not a production or enterprise release. Run 3–5 observed sessions with embedded-DSP or audio-ML verification engineers using non-sensitive files from a recent task.

For each session capture:

- the original question, consequence, and current time/cost
- whether the AI-selected capabilities matched the engineer's intended evidence
- which selected capabilities felt necessary, unnecessary, or missing and whether the engineer revised the question
- whether evidence, methods, limitations, and citations were trusted
- whether the concise answer and key-finding order matched the participant's reading of the evidence
- the participant's AI-assessment agreement and the concrete reason for partial agreement or disagreement
- observed SoundLens completion time compared with reported active time for the recent workflow
- whether the verdict and exported package reduced review or handoff effort
- file-handling, deployment, procurement, and security blockers
- willingness to repeat the workflow with another real pair

Do not treat a successful demo, positive reaction, or one requested feature as validation. The next product investment requires repeated evidence across sessions.

## Reusable Verification Hypothesis

Before implementing persistence, test whether the current single investigation is the useful core of a repeated verification workflow. The hypothesis is:

> Embedded-DSP and audio-ML verification teams repeatedly apply substantially the same approved evidence plan to new targets or builds, and need a versioned recipe, controlled reruns, and reviewable history to do that work safely.

This is not yet a product commitment. Use the current credible MVP first, then show the three non-functional concepts in `docs/validation/coval-concept/`. Do not introduce the Coval analogy before the participant has described a recent workflow; the research must establish repeated work independently of the proposed solution.

Target five 45-minute sessions, with three as the minimum checkpoint:

- at least three hands-on embedded-DSP or audio-ML verification engineers
- one verification or tooling lead where possible
- one product-development manager, platform owner, or R&D manager where possible

Use the [facilitator guide](../validation/coval-validation-facilitator-guide.md) and [interview-notes template](../validation/customer-interview-notes-template.md). Review accumulated evidence after sessions 3 and 5.

### Reusable-Verification Decision Gate

Advance only to one versioned Verification Recipe rerun against one new target when all of the following are supported:

- at least three concrete recent examples where substantially the same checks were repeated
- at least three participants identify reuse, reruns, or history as materially valuable
- at least two participants say session-only behavior blocks real use
- at least two participants select Recipe + Rerun as the most valuable concept
- a clear owner exists for golden references and recipe changes
- no unresolved security requirement invalidates the proposed storage approach
- at least one organization is willing to trial the workflow with another real build or target

If any condition is missing, retain the single-investigation MVP and prioritize the repeated pain actually observed. Do not interpret a concept preference, feature request, or hypothetical willingness as satisfying a gate condition.

Automotive NVH is the leading desk-research segment hypothesis, not a validated market decision. The existing A/B workspace is the smallest inspectable prototype used to test comparison integrity, connected evidence, reviewability, and reuse. See the [cross-domain problem-hypothesis synthesis](research/2026-07-22-problem-hypothesis-synthesis.md).

## Problem Structure

Code every recent-work example against four layers:

1. **Trigger:** the difference, change, anomaly, comparison, or decision that starts the investigation.
2. **Functional job:** establish comparability, determine what changed and whether it matters, investigate plausible explanations, and decide what follows.
3. **Friction:** locate context, match data, recreate processing, review results, coordinate tools, record decisions, or prepare review artifacts.
4. **Consequence:** engineering time, delayed decisions, repeated tests, missed differences, specialist bottlenecks, inconsistent conclusions, or evidence that cannot be audited or reused.

A reported inconvenience is not sufficient validation unless it produces a material consequence.

## Initial Comparison Workflow

The initial workflow to validate is:

1. import repeated recordings
2. identify the reference and candidate plus relevant test and operating-condition context
3. establish whether signals are sufficiently comparable without silently correcting uncertainty
4. apply a repeatable deterministic analysis scope
5. inspect comparison metrics and select an evidence focus
6. drill down into waveform and spectrum evidence
7. produce a traceable explanation or report linked to source evidence and processing scope

## Target Interview Profile

Cross-segment discovery targets:

- automotive NVH engineers
- automotive test and validation engineers
- sound-quality and product-sound engineers
- senior methods or tools specialists and test-lab leads
- NVH team managers and engineering-tools decision makers
- industrial machinery and rotating-equipment engineers
- appliance and broader consumer-product sound teams
- headphone, loudspeaker, and electroacoustic engineers
- hearing-device engineers
- acoustic consultancies and independent test laboratories

## Workflow Interview Questions

- What triggered the last acoustic investigation you completed, and what decision did it need to support?
- Show me the most recent comparison and report you completed. What triggered it and what decision followed?
- How do you locate recordings and verify product variant, operating condition, sensor identity, units, calibration, and test notes?
- Where do you lose the most time or confidence in that workflow?
- How do you decide which differences are meaningful enough to investigate further?
- Which analysis settings or templates must be repeated consistently, and how are they preserved today?
- What are the typical and worst-case numbers of recordings, channels, operating conditions, and reports?
- What makes you trust or distrust an acoustic comparison tool?
- When would you want AI explanation instead of raw evidence tables and charts?
- How do you currently summarize or share comparison findings?
- Who would champion, approve, buy, deploy, or block a tool for this workflow?
- Would a bounded paid pilot be credible, and what outcome would it need to prove?
- What privacy or deployment constraints would block adoption?
- Which parts of the current workflow already work well and should not be replaced?
- What evidence, implementation effort, internal sponsorship, or budget would you commit to a bounded pilot?

## Validation Signals

Positive signals:

- users immediately recognize the workflow as a real part of their job
- users say the ordered comparison overview and evidence selection would save meaningful time
- users trust deterministic evidence more than ad hoc spreadsheet or screenshot workflows
- users say an explanation layer would help communicate findings internally
- users expect to reuse or share reports
- automotive NVH users confirm that context, comparability, repeated processing, result triage, and reporting form one costly workflow
- observed or timed prototype use indicates that a 40–50% reduction in active engineering time is plausible
- a technical champion and economic buyer agree on a bounded pilot outcome
- users expose the same investigation structure across several recent examples even when their analysis methods differ
- observed workflows reveal fragmented context or evidence that creates measurable rework, delay, or review difficulty

## Disconfirming Evidence

Negative signals:

- users say repeated-recording comparison is not painful enough to justify a dedicated tool
- users prefer manual plots or existing acoustic suites without seeing a meaningful workflow gap
- users find the comparison overview unnecessary or untrustworthy
- users say AI explanation adds little beyond tables and charts
- users reject cloud-connected workflows on privacy grounds without a viable local path
- automotive participants describe materially different problems that the current A/B workflow cannot represent
- incumbent tools already solve the end-to-end workflow well enough that switching cost exceeds the expected benefit
- participants value specialized analysis depth but not integrated comparison, traceability, or reporting
- the apparent problem is an enterprise automotive data-management issue that does not recur in accessible adjacent segments
- participants describe inconvenience without material consequences or commercial commitment

## Desk-Research Baseline

The [first NVH opportunity synthesis](research/2026-07-16-nvh-opportunity-synthesis.md) supports the existence and economic relevance of repeated analysis and reporting work. Its strongest sources are incumbent-vendor materials, especially Siemens, so it does not validate SoundLens's solution, adoption, or willingness to pay.

Treat the current evidence as:

- strong evidence that the workflow category exists
- moderate evidence that organizations allocate budget to the problem
- weak evidence that SoundLens's proposed workflow is the correct solution

## Research Program And Cadence

- Conduct 12-16 recent-work interviews across the active discovery segments before declaring one cross-domain problem validated.
- Observe 3-5 real or anonymized workflows rather than relying only on recalled interview descriptions.
- Run representative prototype tasks after the workflow is understood; measure time, manual steps, comparison errors, reviewability, and willingness to reuse the workflow.
- Use an interim checkpoint after every three meaningful interviews or four weeks, whichever comes first, to revise recruiting, hypotheses, and prototype priorities.
- Continue segment-neutral reliability, evidence-integrity, architecture, accessibility, and usability work between checkpoints.
- Log outcomes in a lightweight evidence trail rather than relying on memory.
- Revisit roadmap priority if multiple sessions disconfirm the current wedge.
- Use the [analysis-capability discovery guide](analysis-capability-discovery.md) when the conversation concerns new analyses, customer segmentation, batch scale, or commercial priority.
- Keep identifiable interview notes and confidential customer material outside the public repository; commit only anonymized synthesis and product decisions.

## Hypothesis Table

| Hypothesis | What would support it | What would disconfirm it |
| --- | --- | --- |
| Repeated-recording comparison is painful | Users describe slow, manual, error-prone comparison workflows | Users say current tools already solve it well enough |
| Comparison overview saves meaningful time | Users say the metric overview and drill-down change how they triage recordings | Users say they still need to inspect everything manually |
| AI explanation adds value beyond deterministic tables and charts | Users say it helps interpretation or communication | Users say evidence alone is sufficient and AI adds noise |
| Report export is shared or reused | Users say they send or reuse comparison summaries | Users treat exports as disposable artifacts |
| Cloud privacy is a meaningful blocker | Users raise data-handling concerns early and repeatedly | Users are comfortable with hosted workflows for this data |
| Automotive NVH is the strongest initial segment | Direct participants describe repeated, costly comparison and reporting work that matches the prototype | Interviews reveal stronger pain elsewhere or a poor fit with the current workflow |
| A repeatable workflow can materially reduce active engineering time | Timed workflow tests indicate a plausible 40–50% reduction without loss of trust | Review overhead or missing capabilities erase the expected saving |
| A paid pilot is a credible first buying motion | A technical champion and buyer define a bounded pilot and success criteria | Interest remains exploratory with no owner, budget path, or pilot commitment |

## Problem-Validation Threshold

Do not describe the problem as validated until one coherent segment provides approximately:

- 6-8 recent examples of the same core investigation workflow;
- at least four participants describing material time, delay, risk, or rework;
- at least three observed workflows showing the friction directly;
- at least three prototype tests using representative data;
- at least two organizations discussing a serious pilot;
- at least one concrete commercial commitment such as payment, data access, implementation effort, or an internal sponsor.

These are SoundLens decision rules, not universal research thresholds. A smaller checkpoint may justify another interview, prototype, or bounded technical slice, but it must not be reported as market validation.

## Future Agentic Copilot Hypothesis

The strategic follow-on hypothesis is that target engineers will value a Copilot that can turn an acoustic question into a reviewable investigation, not only explain evidence that the user configured manually.

This hypothesis must not displace validation of the current A/B comparison wedge. Research should first determine which parts of the workflow users would delegate, which actions require approval, and whether reusable investigation recipes create more value than one-off chat assistance.

Additional interview questions:

- Which setup, analysis, inspection, and reporting steps would you trust a Copilot to perform?
- Which actions must always be previewed or confirmed?
- Would you rather receive a finished answer, an editable investigation, or a reusable procedure?
- How do you currently verify that an automated analysis used the correct files, channels, regions, parameters, and calibration?
- Which repeated workflow would be most valuable to describe once and rerun safely?
- What would make an agent-generated chart or conclusion auditable enough for engineering review?
- Which external systems would an approved result need to reach?

Agentic validation signals:

- users prefer an editable investigation over prose-only answers
- users complete representative work faster without losing confidence
- users can predict, review, cancel, and undo Copilot actions
- generated investigations remain numerically faithful and reproducible
- users reuse approved recipes on real work

Agentic disconfirming evidence:

- users want explanation but not action
- reviewing the Copilot's work takes as long as manual operation
- users cannot understand or trust the action trace
- the workflow is too variable to benefit from reusable investigations
- privacy, latency, or cost makes agent operation impractical

## Decision Gates

- Continue investing in the comparison wedge if users repeatedly confirm the pain and the selected-evidence workflow feels materially faster.
- Narrow or change the wedge if users value the analysis workspace but not the comparison workflow.
- Delay larger persistence or platform work until users demonstrate that session-only behavior is a real blocker.
- Start agentic capability work only after the A/B wedge is validated; expand autonomy only when the preceding trust and usability gate passes.
- Add a new deterministic analysis only after the customer-driven analysis program passes its problem-evidence and capability-priority gates.

## Agent Maturity Validation Gates

Agent responsibility expands only when the preceding product and trust evidence exists:

- After A/B comparison and drill-down, verify that users understand the scope, trust the evidence, and save time without AI.
- Before typed investigation planning, verify that users want reviewable plans and that routing, capability selection, sufficiency, and trace inspection meet agreed thresholds.
- Before measured-plus-research synthesis, verify that embedded source support solves a real workflow problem and that users distinguish measured evidence, external theory, and agent hypotheses.
- Before persistence, verify that users need to reopen, resume, share, or regenerate investigations rather than merely wanting longer chat history.
- Before long-running execution, verify that workflows are repetitive and costly enough to justify progress, cancellation, recovery, and resource controls.
- Before bounded autonomy, verify that users understand action classes, approvals, stopping conditions, privacy boundaries, and final engineering responsibility.

After approximately every two meaningful product slices, conduct at least one external workflow review. A polished internal demo is not sufficient evidence to advance maturity.
