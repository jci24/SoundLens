namespace SoundLens.Api.Features.Investigations.Common;

public sealed record InvestigationPlanReview(
    string ContractVersion,
    long InvestigationRevision,
    string Status,
    IReadOnlyList<InvestigationPlanReviewFinding> Findings,
    IReadOnlyList<string> Limitations);

public sealed record InvestigationPlanReviewFinding(
    string FindingId,
    string Category,
    string Severity,
    string Summary,
    IReadOnlyList<string> SourceReferences,
    string RecommendedAction);

public static class InvestigationPlanReviewVersions
{
    public const string VersionOne = "1.0";
}

public static class InvestigationPlanReviewStatuses
{
    public const string Clear = "clear";
    public const string Warnings = "warnings";
    public const string Blocked = "blocked";

    public static readonly IReadOnlySet<string> All =
        new HashSet<string>([Clear, Warnings, Blocked], StringComparer.Ordinal);
}

public static class InvestigationPlanReviewFindingCategories
{
    public const string ScopeConflict = "scope_conflict";
    public const string UnsupportedAssumption = "unsupported_assumption";
    public const string MissingQuestion = "missing_question";
    public const string MissingEvidence = "missing_evidence";
    public const string ChangeImpact = "change_impact";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(
        [ScopeConflict, UnsupportedAssumption, MissingQuestion, MissingEvidence, ChangeImpact],
        StringComparer.Ordinal);
}

public static class InvestigationPlanReviewSeverities
{
    public const string Information = "information";
    public const string Warning = "warning";
    public const string Blocking = "blocking";

    public static readonly IReadOnlySet<string> All =
        new HashSet<string>([Information, Warning, Blocking], StringComparer.Ordinal);
}
