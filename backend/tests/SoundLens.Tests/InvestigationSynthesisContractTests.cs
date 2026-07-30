using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Tests;

public sealed class InvestigationSynthesisContractTests
{
    private static readonly IReadOnlySet<string> EvidenceIds =
        new HashSet<string>(["E-01", "E-02"], StringComparer.Ordinal);

    [Fact]
    public void Parser_AcceptsEvidenceLinkedAllowlistedFindings()
    {
        var result = OpenAiInvestigationSynthesisService.Parse("""
            {
              "interpretation": [
                {
                  "type": "evidence_is_limited",
                  "evidenceIds": ["E-01", "E-02"]
                }
              ],
              "nextActions": [
                {
                  "type": "define_engineer_criterion",
                  "evidenceIds": ["E-02"]
                }
              ]
            }
            """, EvidenceIds);

        var interpretation = Assert.Single(result.Interpretation);
        Assert.Equal(["E-01", "E-02"], interpretation.EvidenceIds);
        Assert.Equal(
            "The cited evidence is limited and should be interpreted cautiously.",
            interpretation.Text);
        Assert.Contains("engineer-owned criterion", Assert.Single(result.NextActions).Text);
    }

    [Fact]
    public void Parser_RejectsUnknownEvidenceId()
    {
        Assert.Throws<InvalidDataException>(() => ParseWithInterpretation(
            "evidence_consistent_for_review",
            "[\"E-99\"]"));
    }

    [Theory]
    [InlineData("numeric_measurement")]
    [InlineData("audible_difference")]
    [InlineData("causal_explanation")]
    [InlineData("physical_spl")]
    [InlineData("standards_compliance")]
    [InlineData("pass_target")]
    [InlineData("accept_target")]
    [InlineData("engineer_verdict")]
    public void Parser_RejectsAnyNonAllowlistedInterpretation(string type)
    {
        Assert.Throws<InvalidDataException>(() => ParseWithInterpretation(
            type,
            "[\"E-01\"]"));
    }

    [Fact]
    public void Parser_RejectsUnknownActionType()
    {
        Assert.Throws<InvalidDataException>(() => OpenAiInvestigationSynthesisService.Parse("""
            {
              "interpretation": [
                {
                  "type": "evidence_contains_differences",
                  "evidenceIds": ["E-01"]
                }
              ],
              "nextActions": [
                {
                  "type": "approve_target",
                  "evidenceIds": ["E-01"]
                }
              ]
            }
            """, EvidenceIds));
    }

    [Fact]
    public void Parser_RejectsUnknownFields()
    {
        Assert.Throws<InvalidDataException>(() => OpenAiInvestigationSynthesisService.Parse("""
            {
              "interpretation": [
                {
                  "type": "evidence_consistent_for_review",
                  "evidenceIds": ["E-01"],
                  "confidence": "high"
                }
              ],
              "nextActions": [
                {
                  "type": "review_evidence_and_limitations",
                  "evidenceIds": ["E-01"]
                }
              ]
            }
            """, EvidenceIds));
    }

    private static GeneratedInvestigationSynthesis ParseWithInterpretation(
        string type,
        string evidenceIds) =>
        OpenAiInvestigationSynthesisService.Parse($$"""
            {
              "interpretation": [
                {
                  "type": "{{type}}",
                  "evidenceIds": {{evidenceIds}}
                }
              ],
              "nextActions": [
                {
                  "type": "review_evidence_and_limitations",
                  "evidenceIds": ["E-01"]
                }
              ]
            }
            """, EvidenceIds);
}
