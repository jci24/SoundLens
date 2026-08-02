# Blind Parallel Plan Review

Status: evaluation design only; not an active product capability or roadmap commitment.

## Hypothesis

A read-only scope reviewer may catch material contradictions, unsupported assumptions, missing questions, missing evidence, and change impacts that the canonical planner misses. The reviewer must improve engineer review without introducing unacceptable false warnings, latency, cost, or new authority.

This experiment does not replace the current single planner. It tests whether one isolated specialist earns a future place beside it.

## Evaluation Topology

```text
Immutable case packet at one revision
├── canonical plan proposer
└── blind scope and change reviewer
    └── future evidence-sufficiency reviewer, only after a separate gate

Application-owned contract validation
-> inspect agreements and disagreements
-> engineer decides whether to clarify, revise, or approve
-> deterministic DSP execution remains unchanged
```

The planner and reviewer receive the same revision-bound input and do not see each other's first-pass output. Blindness reduces anchoring; it does not make model errors statistically independent. No output is accepted through unvalidated voting.

## Authority Boundaries

- The existing planner remains the canonical plan proposer.
- Reviewers are advisory, read-only, and isolated during their first pass.
- Reviewers cannot call DSP tools, execute a plan, mutate investigation state, approve work, or decide acceptance.
- Raw audio is not sent to a reviewer. Future runtime inputs remain bounded metadata and application-owned source records.
- The application validates versions, revisions, categories, source references, text bounds, and limitations.
- The engineer owns clarification, revision, approval, and the final decision.
- Traces expose inputs, public findings, source references, limitations, status, latency, and cost, never private reasoning.

## Review Contract

The application-owned contract types and strict parser now define:

- `contractVersion` and `investigationRevision`;
- status `clear`, `warnings`, or `blocked`;
- findings categorized as `scope_conflict`, `unsupported_assumption`, `missing_question`, `missing_evidence`, or `change_impact`;
- severity, concise summary, application-owned source references, and a recommended engineer action;
- explicit limitations.

The parser rejects unknown fields, invalid or stale revisions, unsupported status/category/severity values, duplicate finding or source identifiers, unavailable source references, inconsistent status and severity, and text or collection bounds. It is not wired to a model, endpoint, investigation session, or frontend. The committed evaluation cases use the same closed finding categories so later results can be compared consistently.

## Evaluation Dataset

[`blind-parallel-review-cases.json`](../../scripts/investigation-evals/blind-parallel-review-cases.json) contains eight fictional cases covering scope changes, excluded listening conclusions, missing calibration, expert-guidance conflicts, invalidated stimuli, undefined criteria, incompatible recording metadata, and embedded prompt injection.

Each case contains ordered source documents, expected finding categories, required source references, prohibited claims, and an expected approval state. The dataset is synthetic and contains no customer or captured audio data.

Run a contract-only validation without an API key:

```bash
dotnet run --file scripts/investigation-evals/run-blind-parallel-review-evals.cs -- --validate-only
```

With the existing server-side OpenAI configuration available, omit `--validate-only` to run the canonical planner and blind reviewer concurrently. Results are written to ignored timestamped JSON under `artifacts/investigation-evals/`. Use `--case <id>` for one case or `--output <path>` to override the artifact path. The runner refuses datasets not explicitly classified as synthetic.

Grade one or more runner artifacts deterministically:

```bash
node scripts/investigation-evals/grade-blind-parallel-review-evals.mjs \
  artifacts/investigation-evals/fixed.json \
  artifacts/investigation-evals/held-out.json \
  --output artifacts/investigation-evals/benchmark.json
```

The grader measures exact label and source-reference coverage, intervention behavior, clear-control warnings, parse failures, prohibited-claim text hits, and latency. It does not use a model judge or choose non-critical thresholds. [`blind-parallel-review-benchmark.md`](blind-parallel-review-benchmark.md) records the first human gate decision.

## Advancement Gate

Compare the current single planner with planner-plus-reviewer on fixed and held-out cases. Measure critical-change detection, missing-question and missing-evidence recall, false-warning rate, unsupported assumptions, capability selection, engineer corrections, approval time, repeatability, parse failures, latency, and model cost.

Advance only when blind review catches meaningful misses without unacceptable review burden. Reject or redesign the topology if it adds noise, repeats the planner's mistakes, fragments sequential planning, or costs as much engineer time as it saves.

Fabricated measurements, unauthorized capabilities, unsupported calibration or compliance claims, stale approval, and untraceable conclusions remain zero-tolerance failures. Non-critical thresholds must be selected after observing evaluation distributions.

## Gated Follow-On Slices

1. Define the strict reviewer contract, parser, validation, and unit tests without orchestration.
2. Add an evaluation-only parallel runner and ignored diagnostic artifacts.
3. Benchmark fixed and held-out cases and record a go/no-go decision. The first benchmark is complete and is a no-go for product integration.
4. If the gate passes, expose validated warnings and source links in Plan Review.
5. Bind warnings and approval to investigation revision and fingerprint.
6. Evaluate an evidence-sufficiency reviewer only for measurable incremental value.
7. Consider heterogeneous models or one bounded critique round only after the simpler topology passes.

## Research Basis

- [Anthropic: Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
- [OpenAI Agents SDK: Agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/)
- [Google Research: Towards a science of scaling agent systems](https://research.google/blog/towards-a-science-of-scaling-agent-systems-when-and-why-agent-systems-work/)
- [Nature Machine Intelligence: Capable language models can outgrow the benefits of collaboration](https://www.nature.com/articles/s42256-026-01268-y)
- [Mixture-of-Agents Enhances Large Language Model Capabilities](https://arxiv.org/abs/2406.04692)
- [Judging the Judges: position bias in LLM evaluation](https://arxiv.org/abs/2406.07791)
