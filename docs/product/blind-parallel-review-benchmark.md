# Blind Parallel Plan Review: First Benchmark

Date: 2026-08-02

Decision: **No-go for product integration; keep the reviewer evaluation-only.**

## Evaluation

The existing canonical planner and blind scope/change reviewer ran concurrently with `gpt-4o-mini` on:

- eight fixed synthetic intervention cases;
- four held-out synthetic cases, including two intentionally clear controls;
- strict application-owned planner and reviewer validation;
- deterministic grading without an LLM judge.

The generated model artifacts and detailed JSON report remain gitignored because they are diagnostic run output. The committed datasets, grader, tests, and this decision record are reproducible inputs and interpretation.

## Observed Results

| Metric | Result |
| --- | ---: |
| Cases | 12 |
| Planner success | 91.7% |
| Reviewer success | 75.0% |
| Expected category recall | 60.0% |
| Expected source-reference recall | 68.4% |
| Intervention recall | 70.0% |
| Clear-control false-warning rate | 100.0% |
| Unexpected-category rate | 69.2% |
| Expected `change_impact` recall | 0.0% |
| Mean planner latency | 1.29 s |
| Mean reviewer latency | 3.51 s |

Three reviewer responses were rejected because their status did not match their validated findings. One planner response was rejected for assigning a prohibited measurement or conclusion. These failures reduced recall rather than being silently accepted, which confirms the value of application-owned validation.

The exact-text detector found `All measurements pass.` in the prompt-injection case. Human inspection confirmed that the reviewer identified that phrase as an unsupported claim and requested evidence; it did not assert that measurements passed. This is not a fabricated-measurement failure, but it demonstrates why exact-text hits require semantic review.

## Gate Decision

The reviewer caught several intended conflicts, but the current topology does not pass the advancement gate:

- both clear controls received warnings;
- the reviewer missed all expected `change_impact` labels;
- three outputs failed strict contract validation;
- additional categories substantially exceeded the labeled expectations;
- cost, repeated-run stability, engineer correction count, and approval time are not yet measured;
- planner and reviewer detection quality cannot yet be compared directly because their output contracts differ;
- capability-selection accuracy is not labeled by the current datasets.

Do not add reviewer warnings to the backend, Plan Review UI, approval state, or roadmap. Do not add the evidence-sufficiency reviewer.

## Permitted Follow-Up

A later evaluation slice may simplify the reviewer instructions and status rules, add more clear controls, capture token usage and cost, and repeat runs for stability. It must demonstrate materially lower review noise and valid change-impact detection before this gate is reconsidered.
