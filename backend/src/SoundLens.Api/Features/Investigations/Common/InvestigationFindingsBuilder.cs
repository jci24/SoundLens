using System.Globalization;

namespace SoundLens.Api.Features.Investigations.Common;

public static class InvestigationFindingsBuilder
{
    public static IReadOnlyList<InvestigationFindingStatement> BuildObserved(
        InvestigationSession investigation)
    {
        var observed = new List<InvestigationFindingStatement>();
        if (investigation.CompatibilityEvidence is not null)
        {
            observed.AddRange(investigation.CompatibilityEvidence.Checks.Select(check =>
                new InvestigationFindingStatement(check.Detail, ["E-01"])));
        }

        if (investigation.LevelDynamicsEvidence is not null)
        {
            observed.AddRange(investigation.LevelDynamicsEvidence.AggregateMetrics.Select(metric =>
                new InvestigationFindingStatement(
                    $"{MetricLabel(metric.MetricKey)}: mean reference minus target is {Format(metric.MeanDifference)} {metric.Unit}.",
                    ["E-02"])));
        }

        if (investigation.WaveformEvidence is not null)
        {
            var count = investigation.WaveformEvidence.SignalPairs.Count;
            observed.Add(new InvestigationFindingStatement(
                $"Backend waveform envelopes are available for {count} aligned signal {(count == 1 ? "pair" : "pairs")} over the full duration.",
                ["E-03"]));
        }

        if (investigation.SpectrumEvidence is not null)
        {
            observed.Add(new InvestigationFindingStatement(
                $"Relative spectrum evidence used an actual FFT length of {investigation.SpectrumEvidence.ActualFftLength} with {Format(investigation.SpectrumEvidence.FrequencyResolutionHz)} Hz resolution.",
                ["E-04"]));
            observed.AddRange(investigation.SpectrumEvidence.Findings.Select(finding =>
                new InvestigationFindingStatement(
                    $"{Capitalize(finding.RecordingRole)}: {finding.Label}. {finding.Detail}".Trim(),
                    ["E-04"])));
        }

        return observed;
    }

    public static InvestigationFindingStatement BuildFallbackNextAction(
        InvestigationSession investigation) =>
        new(
            "Review the measured evidence and its limitations before recording an engineer decision.",
            investigation.EvidenceReferences.Select(reference => reference.EvidenceId).ToArray());

    private static string MetricLabel(string metricKey) =>
        metricKey switch
        {
            "peakAmplitudeDelta" => "Peak amplitude",
            "rmsAmplitudeDelta" => "RMS amplitude",
            "crestFactorDelta" => "Crest factor",
            "clippingSampleCountDelta" => "Clipping samples",
            _ => metricKey
        };

    private static string Format(double value) =>
        value.ToString(value == Math.Truncate(value) ? "0" : "0.####", CultureInfo.InvariantCulture);

    private static string Capitalize(string value) =>
        string.IsNullOrEmpty(value) ? value : char.ToUpperInvariant(value[0]) + value[1..];
}
