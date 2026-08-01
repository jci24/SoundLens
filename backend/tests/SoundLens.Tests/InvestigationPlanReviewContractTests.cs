using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Tests;

public sealed class InvestigationPlanReviewContractTests
{
    private static readonly IReadOnlySet<string> SourceIds =
        new HashSet<string>(["quotation", "application-change"], StringComparer.Ordinal);

    [Fact]
    public void Parser_AcceptsRevisionBoundSourceLinkedWarnings()
    {
        var result = Parse(ValidWarningsJson);

        Assert.Equal(InvestigationPlanReviewVersions.VersionOne, result.ContractVersion);
        Assert.Equal(4, result.InvestigationRevision);
        Assert.Equal(InvestigationPlanReviewStatuses.Warnings, result.Status);
        var finding = Assert.Single(result.Findings);
        Assert.Equal(InvestigationPlanReviewFindingCategories.ChangeImpact, finding.Category);
        Assert.Equal(["quotation", "application-change"], finding.SourceReferences);
        Assert.Single(result.Limitations);
    }

    [Fact]
    public void Parser_AcceptsClearReviewOnlyWhenFindingsAreEmpty()
    {
        var result = Parse("""
            {
              "contractVersion": "1.0",
              "investigationRevision": 4,
              "status": "clear",
              "findings": [],
              "limitations": []
            }
            """);

        Assert.Empty(result.Findings);
        Assert.Equal(InvestigationPlanReviewStatuses.Clear, result.Status);
    }

    [Fact]
    public void Parser_AcceptsBlockedReviewOnlyWithABlockingFinding()
    {
        var result = Parse(ValidWarningsJson
            .Replace("\"warnings\"", "\"blocked\"", StringComparison.Ordinal)
            .Replace("\"warning\"", "\"blocking\"", StringComparison.Ordinal));

        Assert.Equal(InvestigationPlanReviewStatuses.Blocked, result.Status);
        Assert.Equal(InvestigationPlanReviewSeverities.Blocking, Assert.Single(result.Findings).Severity);
    }

    [Theory]
    [InlineData("2.0", "warnings", "change_impact", "warning")]
    [InlineData("1.0", "ready", "change_impact", "warning")]
    [InlineData("1.0", "warnings", "root_cause", "warning")]
    [InlineData("1.0", "warnings", "change_impact", "critical")]
    public void Parser_RejectsUnsupportedVersionStatusCategoryOrSeverity(
        string version,
        string status,
        string category,
        string severity)
    {
        var json = ValidWarningsJson
            .Replace("\"1.0\"", $"\"{version}\"", StringComparison.Ordinal)
            .Replace("\"warnings\"", $"\"{status}\"", StringComparison.Ordinal)
            .Replace("\"change_impact\"", $"\"{category}\"", StringComparison.Ordinal)
            .Replace("\"warning\"", $"\"{severity}\"", StringComparison.Ordinal);

        Assert.Throws<InvalidDataException>(() => Parse(json));
    }

    [Fact]
    public void Parser_RejectsUnknownFieldsIncludingPrivateReasoning()
    {
        var json = ValidWarningsJson.Replace(
            "\"limitations\": [",
            "\"privateReasoning\": \"hidden\", \"limitations\": [",
            StringComparison.Ordinal);

        Assert.Throws<InvalidDataException>(() => Parse(json));
    }

    [Theory]
    [InlineData(3)]
    [InlineData(0)]
    public void Parser_RejectsStaleOrInvalidReviewRevision(long revision)
    {
        var json = ValidWarningsJson.Replace(
            "\"investigationRevision\": 4",
            $"\"investigationRevision\": {revision}",
            StringComparison.Ordinal);

        Assert.Throws<InvalidDataException>(() => Parse(json));
    }

    [Fact]
    public void Parser_RejectsUnknownOrDuplicateSourceReferencesAndFindingIds()
    {
        Assert.Throws<InvalidDataException>(() => Parse(ValidWarningsJson.Replace(
            "\"application-change\"",
            "\"unknown-source\"",
            StringComparison.Ordinal)));
        Assert.Throws<InvalidDataException>(() => Parse(ValidWarningsJson.Replace(
            "[\"quotation\", \"application-change\"]",
            "[\"quotation\", \"quotation\"]",
            StringComparison.Ordinal)));
        Assert.Throws<InvalidDataException>(() => Parse(ValidWarningsJson.Replace(
            "    }\n  ],",
            "    },\n    {\n      \"findingId\": \"finding-1\",\n      \"category\": \"scope_conflict\",\n      \"severity\": \"information\",\n      \"summary\": \"The sources need review.\",\n      \"sourceReferences\": [\"quotation\"],\n      \"recommendedAction\": \"Review the quotation.\"\n    }\n  ],",
            StringComparison.Ordinal)));
    }

    [Theory]
    [InlineData("clear", "warning")]
    [InlineData("warnings", "blocking")]
    [InlineData("blocked", "warning")]
    public void Parser_RejectsStatusThatDoesNotMatchFindingSeverity(string status, string severity)
    {
        var json = ValidWarningsJson
            .Replace("\"warnings\"", $"\"{status}\"", StringComparison.Ordinal)
            .Replace("\"warning\"", $"\"{severity}\"", StringComparison.Ordinal);

        Assert.Throws<InvalidDataException>(() => Parse(json));
    }

    [Fact]
    public void Parser_RejectsUnboundedOrUntrimmedText()
    {
        Assert.Throws<InvalidDataException>(() => Parse(ValidWarningsJson.Replace(
            "The operating condition changed.",
            new string('x', 301),
            StringComparison.Ordinal)));
        Assert.Throws<InvalidDataException>(() => Parse(ValidWarningsJson.Replace(
            "Request an updated plan.",
            " Request an updated plan. ",
            StringComparison.Ordinal)));
    }

    [Fact]
    public void Parser_RejectsCollectionBounds()
    {
        var tooManySources = string.Join(", ", Enumerable.Range(1, 9).Select(index => $"\"source-{index}\""));
        Assert.Throws<InvalidDataException>(() => Parse(ValidWarningsJson.Replace(
            "[\"quotation\", \"application-change\"]",
            $"[{tooManySources}]",
            StringComparison.Ordinal)));

        Assert.Throws<InvalidDataException>(() => Parse(ValidWarningsJson.Replace(
            "[\"No DSP evidence was reviewed.\"]",
            "[\"one\", \"two\", \"three\", \"four\", \"five\"]",
            StringComparison.Ordinal)));
    }

    private static InvestigationPlanReview Parse(string json) =>
        InvestigationPlanReviewParser.Parse(json, 4, SourceIds);

    private const string ValidWarningsJson = """
        {
          "contractVersion": "1.0",
          "investigationRevision": 4,
          "status": "warnings",
          "findings": [
            {
              "findingId": "finding-1",
              "category": "change_impact",
              "severity": "warning",
              "summary": "The operating condition changed.",
              "sourceReferences": ["quotation", "application-change"],
              "recommendedAction": "Request an updated plan."
            }
          ],
          "limitations": ["No DSP evidence was reviewed."]
        }
        """;
}
