using System.Security.Cryptography;
using System.Text;

namespace SoundLens.Api.Features.Investigations.Common;

public static class InvestigationPlanFactory
{
    public const string Version = "investigation-plan-v4";
    public const string CompatibilityCapabilityId = "comparison_integrity";
    public const string LevelDynamicsCapabilityId = "level_dynamics";
    public const string WaveformCapabilityId = "waveform";
    public const string SpectrumCapabilityId = "spectrum";
    public const string CapabilityId = CompatibilityCapabilityId;
    public static readonly IReadOnlyList<string> AllowedCapabilityIds =
        [CompatibilityCapabilityId, LevelDynamicsCapabilityId, WaveformCapabilityId, SpectrumCapabilityId];

    public static InvestigationPlan Create(GeneratedInvestigationPlan generated)
    {
        var selected = NormalizeCapabilities(generated.CapabilityIds);
        return CreatePlan(generated.Objective, generated.StepTitle, generated.StepPurpose, selected);
    }

    public static InvestigationPlan Reconfigure(
        InvestigationPlan current,
        IReadOnlyList<string> capabilityIds) =>
        CreatePlan(
            current.Objective,
            current.Steps.First(step => step.CapabilityId == CompatibilityCapabilityId).Title,
            current.Steps.First(step => step.CapabilityId == CompatibilityCapabilityId).Purpose,
            NormalizeCapabilities(capabilityIds));

    public static IReadOnlyList<string> NormalizeCapabilities(IReadOnlyList<string> capabilityIds)
    {
        if (capabilityIds.Any(id => !AllowedCapabilityIds.Contains(id, StringComparer.Ordinal)))
        {
            throw new InvestigationStateException("The plan contains an unavailable capability.");
        }

        return AllowedCapabilityIds
            .Where(id => id == CompatibilityCapabilityId || capabilityIds.Contains(id, StringComparer.Ordinal))
            .ToArray();
    }

    private static InvestigationPlan CreatePlan(
        string objective,
        string compatibilityTitle,
        string compatibilityPurpose,
        IReadOnlyList<string> capabilityIds)
    {
        var steps = capabilityIds.Select((capabilityId, index) =>
            BuildStep(capabilityId, index + 1, compatibilityTitle, compatibilityPurpose)).ToArray();
        var canonical = string.Join('\n',
            new[] { $"version={Version}", $"objective={objective}" }
                .Concat(steps.SelectMany(step => new[]
                {
                    $"step_id={step.StepId}",
                    $"title={step.Title}",
                    $"purpose={step.Purpose}",
                    $"capability={step.CapabilityId}",
                    $"required_evidence={string.Join(',', step.RequiredEvidence)}",
                    $"completion={string.Join('|', step.CompletionCriteria)}",
                    $"cost={step.CostClass}",
                    $"requires_approval={step.RequiresApproval.ToString().ToLowerInvariant()}"
                })));
        var fingerprint = $"sha256:{Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(canonical)))}";

        return new InvestigationPlan(
            $"plan_v4_{fingerprint[7..31]}",
            Version,
            fingerprint,
            objective,
            steps);
    }

    private static InvestigationPlanStep BuildStep(
        string capabilityId,
        int order,
        string compatibilityTitle,
        string compatibilityPurpose) =>
        capabilityId switch
        {
            CompatibilityCapabilityId => new(
                $"step-{order}",
                order,
                compatibilityTitle,
                compatibilityPurpose,
                CompatibilityCapabilityId,
                "Comparison integrity",
                ["sample_rate", "time_scope", "signal_alignment", "calibration_state", "provenance"],
                ["Compatibility checks and limitations are available for engineer review."],
                "bounded",
                RequiresApproval: true),
            LevelDynamicsCapabilityId => new(
                $"step-{order}",
                order,
                "Compare level and dynamics",
                "Measure aligned peak amplitude, RMS amplitude, crest factor, and clipping samples.",
                LevelDynamicsCapabilityId,
                "Level and dynamics",
                ["aligned_signals", "peak_amplitude", "rms_amplitude", "crest_factor", "clipping_samples", "provenance"],
                ["Level and dynamics measurements and limitations are available for engineer review."],
                "bounded",
                RequiresApproval: true),
            WaveformCapabilityId => new(
                $"step-{order}",
                order,
                "Inspect time-domain evidence",
                "Render backend-computed reference and target min/max waveform envelopes over the full duration.",
                WaveformCapabilityId,
                "Waveform",
                ["aligned_signals", "normalized_amplitude", "time_scope", "waveform_envelope", "provenance"],
                ["Backend-computed waveform evidence and limitations are available for engineer review."],
                "bounded",
                RequiresApproval: true),
            SpectrumCapabilityId => new(
                $"step-{order}",
                order,
                "Inspect frequency-domain evidence",
                "Render backend-computed reference and target relative line spectra over the full duration.",
                SpectrumCapabilityId,
                "Spectrum",
                ["aligned_signals", "relative_spectrum", "fft_method", "spectral_findings", "provenance"],
                ["Backend-computed spectrum evidence, findings, methods, and limitations are available for engineer review."],
                "bounded",
                RequiresApproval: true),
            _ => throw new InvestigationStateException("The plan contains an unavailable capability.")
        };
}
