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
              "limitations": []
            }
            """;

        Assert.Throws<InvalidDataException>(() => OpenAiInvestigationPlanGenerator.Parse(json));
    }

}
