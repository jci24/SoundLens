# Frontend Architecture

Last updated: 2026-07-31

## Purpose

The frontend is a responsive renderer and approval surface for the session-scoped investigation workflow. It is not a numerical authority or a general analysis workbench.

## Active Routes

- `/`
- `/investigations/new`
- `/investigations/current/plan`
- `/investigations/current/run`
- `/investigations/current/review`

`/` restores the current session and resolves the correct state. Legacy route names redirect to `/` for old bookmarks; they do not have separate pages or navigation.

## Feature Structure

```text
src/
  features/
    investigations/
      components/
      services/
      types.ts
    import/
      services/importFiles.ts
  components/ui/
    button.tsx
    sonner.tsx
```

The investigation components own the four visible states. `importFiles.ts` is retained as the minimal browser upload adapter used by New investigation.

The Running state derives progress only from backend plan steps and step states. Completed evidence and explicit skipped states count as settled work; AI-synthesis preparation is shown as a separate phase and is never counted as another evidence item. Cancellation copy distinguishes a run with retained partial evidence from one cancelled before any evidence completed.

## Rendering Contract

- Render only backend-owned evidence and metadata.
- Never calculate waveform bins, spectrum bins, metrics, compatibility, or provenance in React.
- Keep evidence IDs, units, methods, scope, calibration state, and limitations visible.
- Treat missing evidence as absent, not as a disabled fictional result.
- Keep AI plan language separate from deterministic execution and evidence.
- Never render AI as the acceptance owner.

## Interaction Contract

- Primary actions remain visible.
- Plan approval submits the exact current revision and fingerprint.
- Plan review presents the AI-selected, backend-validated evidence sequence without analysis-type controls.
- To change investigation scope, the engineer edits the question or context and lets AI generate a new revision and fingerprint.
- Running consumes public SSE activity and supports cancellation.
- Evidence citations focus the corresponding evidence card with keyboard and pointer.
- Loading, missing-session, stale, incompatible, cancelled, and failed states stay explicit.

## Visual Contract

- Prototype-led compact header and four-step progress indicator
- Geist interface typography and Geist Mono for evidence identifiers/data
- Semantic SoundLens tokens with restrained cyan analysis accent
- Flat surfaces, hairline separation, and paired component SCSS
- Three-column answer-first Results workspace above 900px
- Ordered single-column content below 900px

## AI Work Visibility

- Coval's evaluation lifecycle is a UX reference for visible staged work, inspectable progress, and human review beside AI output. SoundLens retains its own light visual language and acoustic-verification workflow.
- While AI plan generation is in flight, show only public workflow phases: reading structured context, matching validated capabilities, and preparing the approval contract.
- Keep successful fast responses visible briefly enough for users to perceive the transition. Do not delay or conceal failures.
- Never expose or imitate hidden reasoning. Do not label deterministic DSP execution as AI thinking.
- Keep the selected validated-capability count explicit without adding fictional steps.
- Render level/dynamics values exactly as returned by the backend, including normalized-FS, ratio, sample-count units, scope, methods, and limitations.
- Restore waveform arrays from the backend using the approved `E-03` descriptor. The investigation-native SVG maps returned min/max bins to display coordinates but never computes or modifies DSP bins.
- Restore relative spectrum points from the backend using the approved `E-04` descriptor. The logarithmic-frequency SVG discloses the actual FFT method and presents bounded findings without inferring audibility or cause.
- Lead with the backend-rendered AI answer, then render ordered deterministic key findings. Open cited primary evidence first and preserve every remaining produced item under All evidence; citations open and focus the corresponding disclosure.
- Keep limitations non-collapsible and visible at the top of the review rail on desktop and immediately after the answer below 900px.
- Keep optional AI-assessment feedback separate from the visibly engineer-owned verdict. Submit both bounded human-review layers with the current revision and download Markdown/PDF artifacts only from backend export endpoints.

## Commands

```bash
cd frontend
npm install
npm run lint
npm run build
npm run test:run
```
