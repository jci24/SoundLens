using System.Text.Json;

namespace SoundLens.Api.Features.Investigations.Common;

public static class InvestigationPlanReviewParser
{
    public const int MaximumFindings = 12;
    public const int MaximumSourceReferences = 8;
    public const int MaximumLimitations = 4;

    private static readonly string[] RootProperties =
        ["contractVersion", "investigationRevision", "status", "findings", "limitations"];
    private static readonly string[] FindingProperties =
        ["findingId", "category", "severity", "summary", "sourceReferences", "recommendedAction"];

    public static InvestigationPlanReview Parse(
        string json,
        long expectedInvestigationRevision,
        IReadOnlySet<string> availableSourceIds)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(expectedInvestigationRevision, 1);
        ArgumentNullException.ThrowIfNull(availableSourceIds);

        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;
            if (!HasExactProperties(root, RootProperties))
            {
                throw Invalid("did not match the required contract");
            }

            var contractVersion = ReadPropertyString(root, "contractVersion", 10);
            if (contractVersion != InvestigationPlanReviewVersions.VersionOne)
            {
                throw Invalid("version was unsupported");
            }

            var revisionElement = root.GetProperty("investigationRevision");
            if (revisionElement.ValueKind != JsonValueKind.Number ||
                !revisionElement.TryGetInt64(out var revision) ||
                revision < 1 ||
                revision != expectedInvestigationRevision)
            {
                throw Invalid("revision was stale or invalid");
            }

            var status = ReadPropertyString(root, "status", 20);
            if (!InvestigationPlanReviewStatuses.All.Contains(status))
            {
                throw Invalid("status was invalid");
            }

            var findings = ReadFindings(root.GetProperty("findings"), availableSourceIds);
            ValidateStatus(status, findings);
            var limitations = ReadStringArray(
                root.GetProperty("limitations"),
                "limitations",
                0,
                MaximumLimitations,
                300);

            return new InvestigationPlanReview(
                contractVersion,
                revision,
                status,
                findings,
                limitations);
        }
        catch (JsonException exception)
        {
            throw new InvalidDataException("The plan review was not valid JSON.", exception);
        }
    }

    private static IReadOnlyList<InvestigationPlanReviewFinding> ReadFindings(
        JsonElement element,
        IReadOnlySet<string> availableSourceIds)
    {
        if (element.ValueKind != JsonValueKind.Array || element.GetArrayLength() > MaximumFindings)
        {
            throw Invalid("findings were invalid");
        }

        var findings = element.EnumerateArray()
            .Select(item => ReadFinding(item, availableSourceIds))
            .ToArray();
        if (findings.Select(finding => finding.FindingId).Distinct(StringComparer.Ordinal).Count() != findings.Length)
        {
            throw Invalid("finding identifiers were duplicated");
        }
        return findings;
    }

    private static InvestigationPlanReviewFinding ReadFinding(
        JsonElement element,
        IReadOnlySet<string> availableSourceIds)
    {
        if (!HasExactProperties(element, FindingProperties))
        {
            throw Invalid("finding did not match the required contract");
        }

        var category = ReadPropertyString(element, "category", 40);
        var severity = ReadPropertyString(element, "severity", 20);
        if (!InvestigationPlanReviewFindingCategories.All.Contains(category) ||
            !InvestigationPlanReviewSeverities.All.Contains(severity))
        {
            throw Invalid("finding category or severity was invalid");
        }

        var sourceReferences = ReadStringArray(
            element.GetProperty("sourceReferences"),
            "source references",
            1,
            MaximumSourceReferences,
            80);
        if (sourceReferences.Any(sourceId => !availableSourceIds.Contains(sourceId)))
        {
            throw Invalid("finding cited a source outside the current revision");
        }

        return new InvestigationPlanReviewFinding(
            ReadPropertyString(element, "findingId", 40),
            category,
            severity,
            ReadPropertyString(element, "summary", 300),
            sourceReferences,
            ReadPropertyString(element, "recommendedAction", 300));
    }

    private static IReadOnlyList<string> ReadStringArray(
        JsonElement element,
        string label,
        int minimumCount,
        int maximumCount,
        int maximumLength)
    {
        if (element.ValueKind != JsonValueKind.Array ||
            element.GetArrayLength() < minimumCount ||
            element.GetArrayLength() > maximumCount)
        {
            throw Invalid($"{label} were invalid");
        }

        var values = element.EnumerateArray()
            .Select(item => ReadString(item, label, maximumLength))
            .ToArray();
        if (values.Distinct(StringComparer.Ordinal).Count() != values.Length)
        {
            throw Invalid($"{label} were duplicated");
        }
        return values;
    }

    private static string ReadPropertyString(JsonElement parent, string propertyName, int maximumLength) =>
        ReadString(parent.GetProperty(propertyName), propertyName, maximumLength);

    private static string ReadString(JsonElement element, string label, int maximumLength)
    {
        if (element.ValueKind != JsonValueKind.String)
        {
            throw Invalid($"{label} was invalid");
        }
        var value = element.GetString() ?? string.Empty;
        if (value.Length is 0 || value.Length > maximumLength || value.Trim() != value)
        {
            throw Invalid($"{label} was invalid");
        }
        return value;
    }

    private static void ValidateStatus(
        string status,
        IReadOnlyList<InvestigationPlanReviewFinding> findings)
    {
        var hasBlockingFinding = findings.Any(
            finding => finding.Severity == InvestigationPlanReviewSeverities.Blocking);
        if ((status == InvestigationPlanReviewStatuses.Clear && findings.Count != 0) ||
            (status == InvestigationPlanReviewStatuses.Warnings && (findings.Count == 0 || hasBlockingFinding)) ||
            (status == InvestigationPlanReviewStatuses.Blocked && !hasBlockingFinding))
        {
            throw Invalid("status did not match the validated findings");
        }
    }

    private static bool HasExactProperties(JsonElement element, IReadOnlyCollection<string> expected)
    {
        if (element.ValueKind != JsonValueKind.Object)
        {
            return false;
        }
        var properties = element.EnumerateObject().Select(property => property.Name).ToArray();
        return properties.Length == expected.Count && properties.All(expected.Contains);
    }

    private static InvalidDataException Invalid(string reason) =>
        new($"The plan review {reason}.");
}
