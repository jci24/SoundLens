using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Tests;

public sealed class InvestigationPlanContractTests
{
    [Fact]
    public void Parser_AcceptsOnlyTheBoundedPlanLanguageContract()
    {
        var result = OpenAiInvestigationPlanGenerator.Parse("""
            {
              "objective": "Establish whether the recordings can be compared safely.",
              "stepTitle": "Check comparison integrity",
              "stepPurpose": "Review compatibility and provenance before interpreting differences.",
              "capabilityIds": ["comparison_integrity"],
              "limitations": ["Acceptance remains an engineer decision."]
            }
            """);

        var plan = InvestigationPlanFactory.Create(result);

        Assert.Equal(InvestigationPlanFactory.CapabilityId, Assert.Single(plan.Steps).CapabilityId);
        Assert.True(plan.Steps[0].RequiresApproval);
        Assert.StartsWith("sha256:", plan.Fingerprint, StringComparison.Ordinal);
    }

    [Fact]
    public void Parser_RejectsUnknownFields()
    {
        Assert.Throws<InvalidDataException>(() => OpenAiInvestigationPlanGenerator.Parse("""
            {
              "objective": "Compare the files.",
              "stepTitle": "Run everything",
              "stepPurpose": "Do work.",
              "capabilityIds": ["comparison_integrity"],
              "limitations": [],
              "pass": true
            }
            """));
    }

    [Theory]
    [InlineData("The target passes the release gate.")]
    [InlineData("The change is audible.")]
    [InlineData("The sample-rate difference is 3 kHz.")]
    public void Parser_RejectsMeasurementsOrConclusions(string objective)
    {
        var json = $$"""
            {
              "objective": "{{objective}}",
              "stepTitle": "Check comparison integrity",
              "stepPurpose": "Review compatibility evidence.",
              "capabilityIds": ["comparison_integrity"],
              "limitations": []
            }
            """;

        Assert.Throws<InvalidDataException>(() => OpenAiInvestigationPlanGenerator.Parse(json));
    }

    [Fact]
    public void Parser_AcceptsValidatedLevelDynamicsSelection()
    {
        var result = OpenAiInvestigationPlanGenerator.Parse("""
            {
              "objective": "Compare the target level and dynamics with the reference.",
              "stepTitle": "Check comparison integrity",
              "stepPurpose": "Establish a safe evidence scope.",
              "capabilityIds": ["comparison_integrity", "level_dynamics"],
              "limitations": ["Digital amplitude is not calibrated physical SPL."]
            }
            """);

        var plan = InvestigationPlanFactory.Create(result);

        Assert.Equal(
            [InvestigationPlanFactory.CompatibilityCapabilityId, InvestigationPlanFactory.LevelDynamicsCapabilityId],
            plan.Steps.Select(step => step.CapabilityId));
    }

    [Fact]
    public void Parser_AcceptsValidatedWaveformSelectionInSafeOrder()
    {
        var result = OpenAiInvestigationPlanGenerator.Parse("""
            {
              "objective": "Compare the target transient timing with the reference.",
              "stepTitle": "Check comparison integrity",
              "stepPurpose": "Establish a safe evidence scope.",
              "capabilityIds": ["waveform", "comparison_integrity"],
              "limitations": ["Waveform envelopes do not preserve every source sample."]
            }
            """);

        var plan = InvestigationPlanFactory.Create(result);

        Assert.Equal(
            [InvestigationPlanFactory.CompatibilityCapabilityId, InvestigationPlanFactory.WaveformCapabilityId],
            plan.Steps.Select(step => step.CapabilityId));
    }

    [Fact]
    public void Parser_AcceptsValidatedSpectrumSelectionInSafeOrder()
    {
        var result = OpenAiInvestigationPlanGenerator.Parse("""
            {
              "objective": "Compare tonal and harmonic content in the target with the reference.",
              "stepTitle": "Check comparison integrity",
              "stepPurpose": "Establish a safe evidence scope.",
              "capabilityIds": ["spectrum", "comparison_integrity"],
              "limitations": ["Relative spectra do not establish audibility."]
            }
            """);

        var plan = InvestigationPlanFactory.Create(result);

        Assert.Equal(
            [InvestigationPlanFactory.CompatibilityCapabilityId, InvestigationPlanFactory.SpectrumCapabilityId],
            plan.Steps.Select(step => step.CapabilityId));
    }

    [Fact]
    public void Parser_RejectsUnknownCapability()
    {
        Assert.Throws<InvalidDataException>(() => OpenAiInvestigationPlanGenerator.Parse("""
            {
              "objective": "Compare the recordings.",
              "stepTitle": "Check comparison integrity",
              "stepPurpose": "Establish a safe evidence scope.",
              "capabilityIds": ["comparison_integrity", "psychoacoustic_quality"],
              "limitations": []
            }
            """));
    }

}
