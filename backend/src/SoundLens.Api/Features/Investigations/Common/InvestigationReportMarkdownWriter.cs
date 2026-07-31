using System.Globalization;
using System.Text;

namespace SoundLens.Api.Features.Investigations.Common;

public static class InvestigationReportMarkdownWriter
{
    public static string Write(PreparedInvestigationReport document)
    {
        var investigation = document.Investigation;
        var builder = new StringBuilder();
        builder.AppendLine("# SoundLens audio-verification investigation");
        builder.AppendLine();
        builder.AppendLine($"- Investigation: `{investigation.InvestigationId}`");
        builder.AppendLine($"- Exported: {document.ExportedAtUtc:yyyy-MM-dd HH:mm:ss} UTC");
        builder.AppendLine($"- Decision: {VerdictLabel(investigation.Review?.Verdict)}");
        builder.AppendLine();
        builder.AppendLine("## Engineering question");
        builder.AppendLine();
        builder.AppendLine(investigation.Question);
        builder.AppendLine();
        AddRecordingAndContext(builder, investigation);
        AddPlan(builder, investigation);
        AddEvidence(builder, investigation);
        AddFindings(builder, investigation);
        AddLimitations(builder, investigation);
        AddActivity(builder, investigation);
        AddReview(builder, investigation);
        AddTraceability(builder, investigation);
        return builder.ToString();
    }

    private static void AddRecordingAndContext(StringBuilder builder, InvestigationSession investigation)
    {
        builder.AppendLine("## Recording pair and context");
        builder.AppendLine();
        builder.AppendLine($"- Reference: {investigation.Reference.FileName} (`{investigation.Reference.RecordingId}`)");
        builder.AppendLine($"- Target: {investigation.Target.FileName} (`{investigation.Target.RecordingId}`)");
        builder.AppendLine($"- Sample rates: {investigation.Reference.SampleRate} Hz / {investigation.Target.SampleRate} Hz");
        builder.AppendLine($"- Channels: {investigation.Reference.ChannelMode} / {investigation.Target.ChannelMode}");
        AddOptional(builder, "Product", investigation.Context.Product);
        AddOptional(builder, "Build", investigation.Context.Build);
        AddOptional(builder, "Firmware", investigation.Context.Firmware);
        AddOptional(builder, "Test condition", investigation.Context.TestCondition);
        AddOptional(builder, "Acceptance criterion", investigation.Context.AcceptanceCriterion);
        builder.AppendLine();
    }

    private static void AddPlan(StringBuilder builder, InvestigationSession investigation)
    {
        builder.AppendLine("## Approved plan");
        builder.AppendLine();
        builder.AppendLine($"Objective: {investigation.Plan!.Objective}");
        builder.AppendLine();
        foreach (var step in investigation.Plan.Steps)
        {
            var state = investigation.Steps.Single(item => item.StepId == step.StepId);
            builder.AppendLine($"{step.Order}. **{step.CapabilityLabel}** — {state.Status}");
            builder.AppendLine($"   - Purpose: {step.Purpose}");
            builder.AppendLine($"   - Evidence: {(state.EvidenceIds.Count == 0 ? "none" : string.Join(", ", state.EvidenceIds))}");
        }
        builder.AppendLine();
    }

    private static void AddEvidence(StringBuilder builder, InvestigationSession investigation)
    {
        builder.AppendLine("## Deterministic evidence");
        builder.AppendLine();
        var compatibility = investigation.CompatibilityEvidence!;
        builder.AppendLine("### E-01 — Comparison integrity");
        foreach (var check in compatibility.Checks)
            builder.AppendLine($"- {check.Label} [{check.Status}]: {check.Detail}");

        if (investigation.LevelDynamicsEvidence is { } dynamics)
        {
            builder.AppendLine();
            builder.AppendLine("### E-02 — Level and dynamics");
            builder.AppendLine($"Difference convention: {dynamics.DifferenceConvention}");
            foreach (var metric in dynamics.AggregateMetrics)
                builder.AppendLine($"- {MetricLabel(metric.MetricKey)}: mean reference minus target {Format(metric.MeanDifference)} {metric.Unit}; {metric.ComparedPairCount} aligned pair(s)");
            builder.AppendLine("Methods:");
            foreach (var method in dynamics.Methods)
                builder.AppendLine($"- {method.Label}: `{method.MethodId}@{method.MethodVersion}` — {method.Definition}");
        }

        if (investigation.WaveformEvidence is { } waveform)
        {
            builder.AppendLine();
            builder.AppendLine("### E-03 — Waveform");
            builder.AppendLine($"- Scope: {waveform.Scope}");
            builder.AppendLine($"- Method: `{waveform.MethodId}@{waveform.MethodVersion}`");
            builder.AppendLine($"- Descriptor: {waveform.BinCount} backend-computed min/max bins; {waveform.AmplitudeUnit}");
            builder.AppendLine($"- Aligned signal pairs: {waveform.SignalPairs.Count}");
        }

        if (investigation.SpectrumEvidence is { } spectrum)
        {
            builder.AppendLine();
            builder.AppendLine("### E-04 — Spectrum");
            builder.AppendLine($"- Scope: {spectrum.Scope}");
            builder.AppendLine($"- Method: {spectrum.SpectrumType}; {spectrum.Window} window; actual FFT {spectrum.ActualFftLength}");
            builder.AppendLine($"- Resolution: {Format(spectrum.FrequencyResolutionHz)} Hz; amplitude {spectrum.AmplitudeUnit}");
            foreach (var finding in spectrum.Findings)
                builder.AppendLine($"- {finding.RecordingRole}: {finding.Label}{(string.IsNullOrWhiteSpace(finding.Detail) ? string.Empty : $" — {finding.Detail}")}");
        }
        builder.AppendLine();
    }

    private static void AddFindings(StringBuilder builder, InvestigationSession investigation)
    {
        var findings = investigation.GroundedFindings!;
        builder.AppendLine("## Findings");
        builder.AppendLine();
        builder.AppendLine($"### Answer — AI selected, backend rendered ({findings.SynthesisStatus})");
        if (findings.Answer is null) builder.AppendLine("- Not available.");
        else AddStatements(builder, [findings.Answer]);
        builder.AppendLine();
        builder.AppendLine("### Key findings — AI ordered, deterministic text");
        if (findings.KeyFindings.Count == 0) builder.AppendLine("- Not available.");
        else AddStatements(builder, findings.KeyFindings);
        builder.AppendLine();
        builder.AppendLine("### Observed — deterministic");
        AddStatements(builder, findings.Observed);
        builder.AppendLine();
        builder.AppendLine("### Primary evidence — ordinal selection, no score");
        builder.AppendLine(findings.PrimaryEvidenceIds.Count == 0
            ? "- Not available."
            : $"- {string.Join(", ", findings.PrimaryEvidenceIds)}");
        builder.AppendLine();
        builder.AppendLine("### Next actions");
        AddStatements(builder, findings.NextActions);
        builder.AppendLine();
    }

    private static void AddLimitations(StringBuilder builder, InvestigationSession investigation)
    {
        builder.AppendLine("## Limitations");
        builder.AppendLine();
        foreach (var limitation in investigation.Limitations)
            builder.AppendLine($"- {limitation}");
        builder.AppendLine();
    }

    private static void AddActivity(StringBuilder builder, InvestigationSession investigation)
    {
        builder.AppendLine("## Activity trace");
        builder.AppendLine();
        foreach (var activity in investigation.Activity)
            builder.AppendLine($"{activity.Sequence}. [{activity.Status}] {activity.Action} — {activity.Intent}");
        builder.AppendLine();
    }

    private static void AddReview(StringBuilder builder, InvestigationSession investigation)
    {
        builder.AppendLine("## Human review");
        builder.AppendLine();
        builder.AppendLine($"- AI-assessment agreement: {AssessmentAgreementLabel(investigation.Review?.AssessmentAgreement)}");
        builder.AppendLine($"- AI-assessment note: {investigation.Review?.AssessmentNote ?? "None"}");
        builder.AppendLine($"- Verdict: {VerdictLabel(investigation.Review?.Verdict)}");
        builder.AppendLine($"- Reviewer note: {investigation.Review?.ReviewerNote ?? "None"}");
        builder.AppendLine();
    }

    private static void AddTraceability(StringBuilder builder, InvestigationSession investigation)
    {
        builder.AppendLine("## Traceability");
        builder.AppendLine();
        builder.AppendLine($"- Plan fingerprint: `{investigation.Plan!.Fingerprint}`");
        foreach (var reference in investigation.EvidenceReferences)
            builder.AppendLine($"- {reference.EvidenceId}: `{reference.ProvenanceFingerprint}`");
        builder.AppendLine($"- Reference content: `{investigation.CompatibilityEvidence!.Provenance.RecordingAFingerprint}`");
        builder.AppendLine($"- Target content: `{investigation.CompatibilityEvidence.Provenance.RecordingBFingerprint}`");
        builder.AppendLine($"- Implementation: `{investigation.CompatibilityEvidence.Provenance.ImplementationId}@{investigation.CompatibilityEvidence.Provenance.ImplementationVersion}`");
        builder.AppendLine($"- Decoder: `{investigation.CompatibilityEvidence.Provenance.DecoderId}@{investigation.CompatibilityEvidence.Provenance.DecoderVersion}`");
    }

    private static void AddStatements(StringBuilder builder, IReadOnlyList<InvestigationFindingStatement> statements)
    {
        foreach (var statement in statements)
            builder.AppendLine($"- {statement.Text} [{string.Join(", ", statement.EvidenceIds)}]");
    }

    private static void AddOptional(StringBuilder builder, string label, string? value)
    {
        if (!string.IsNullOrWhiteSpace(value)) builder.AppendLine($"- {label}: {value}");
    }

    internal static string VerdictLabel(string? verdict) => verdict switch
    {
        InvestigationVerdicts.Accept => "Accept",
        InvestigationVerdicts.NeedsInvestigation => "Needs investigation",
        InvestigationVerdicts.Reject => "Reject",
        _ => "No decision"
    };

    private static string AssessmentAgreementLabel(string? agreement) => agreement switch
    {
        InvestigationAssessmentAgreements.Agree => "Agree",
        InvestigationAssessmentAgreements.PartiallyAgree => "Partially agree",
        InvestigationAssessmentAgreements.Disagree => "Disagree",
        _ => "Not reviewed"
    };

    private static string MetricLabel(string key) => key switch
    {
        "peakAmplitudeDelta" => "Peak amplitude",
        "rmsAmplitudeDelta" => "RMS amplitude",
        "crestFactorDelta" => "Crest factor",
        "clippingSampleCountDelta" => "Clipping samples",
        _ => key
    };

    private static string Format(double value) =>
        value.ToString(value == Math.Truncate(value) ? "0" : "0.####", CultureInfo.InvariantCulture);
}
