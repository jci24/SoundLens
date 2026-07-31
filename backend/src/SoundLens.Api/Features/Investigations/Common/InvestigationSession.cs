namespace SoundLens.Api.Features.Investigations.Common;

public sealed record InvestigationRecording(
    string RecordingId,
    string FileName,
    long SizeBytes,
    double DurationSeconds,
    int SampleRate,
    int Channels,
    string ChannelMode);

public sealed record InvestigationContext(
    string? Product,
    string? Build,
    string? Firmware,
    string? TestCondition,
    string? AcceptanceCriterion);

public sealed record InvestigationPlan(
    string PlanId,
    string Version,
    string Fingerprint,
    string Objective,
    IReadOnlyList<InvestigationPlanStep> Steps);

public sealed record InvestigationPlanStep(
    string StepId,
    int Order,
    string Title,
    string Purpose,
    string CapabilityId,
    string CapabilityLabel,
    IReadOnlyList<string> RequiredEvidence,
    IReadOnlyList<string> CompletionCriteria,
    string CostClass,
    bool RequiresApproval);

public sealed record InvestigationStepState(
    string StepId,
    string Status,
    IReadOnlyList<string> EvidenceIds);

public sealed record InvestigationActivityEvent(
    int Sequence,
    string Intent,
    string Action,
    string Status,
    IReadOnlyList<string> EvidenceIds,
    IReadOnlyList<string> Limitations);

public sealed record InvestigationEvidenceReference(
    string EvidenceId,
    string EvidenceType,
    string Scope,
    string ProvenanceFingerprint);

public sealed record InvestigationCompatibilityEvidence(
    string EvidenceId,
    string EvidenceType,
    string Scope,
    string Status,
    RecordingPairSnapshot RecordingPair,
    IReadOnlyList<InvestigationCompatibilityCheck> Checks,
    IReadOnlyList<string> Limitations,
    InvestigationProvenanceSnapshot Provenance);

public sealed record InvestigationLevelDynamicsEvidence(
    string EvidenceId,
    string EvidenceType,
    string Scope,
    string DifferenceConvention,
    IReadOnlyList<InvestigationLevelDynamicsObservation> Observations,
    IReadOnlyList<InvestigationMetricAggregate> AggregateMetrics,
    IReadOnlyList<InvestigationMetricMethod> Methods,
    IReadOnlyList<string> Limitations,
    InvestigationProvenanceSnapshot Provenance);

public sealed record InvestigationLevelDynamicsObservation(
    string ReferenceSignalId,
    string ReferenceDisplayName,
    string TargetSignalId,
    string TargetDisplayName,
    double PeakAmplitudeReference,
    double PeakAmplitudeTarget,
    double PeakAmplitudeDelta,
    double RmsAmplitudeReference,
    double RmsAmplitudeTarget,
    double RmsAmplitudeDelta,
    double CrestFactorReference,
    double CrestFactorTarget,
    double CrestFactorDelta,
    int ClippingSampleCountReference,
    int ClippingSampleCountTarget,
    int ClippingSampleCountDelta);

public sealed record InvestigationMetricAggregate(
    string MetricKey,
    string Unit,
    int ComparedPairCount,
    int MissingValueCount,
    double MeanDifference,
    double MedianDifference,
    double MinimumDifference,
    double MaximumDifference,
    double Spread);

public sealed record InvestigationMetricMethod(
    string MetricKey,
    string Label,
    string Unit,
    string MethodId,
    string MethodVersion,
    string Definition);

public sealed record InvestigationWaveformEvidence(
    string EvidenceId,
    string EvidenceType,
    string Scope,
    int BinCount,
    string AmplitudeUnit,
    string MethodId,
    string MethodVersion,
    IReadOnlyList<InvestigationWaveformSignalPair> SignalPairs,
    IReadOnlyList<string> Limitations,
    InvestigationProvenanceSnapshot Provenance);

public sealed record InvestigationWaveformSignalPair(
    string ReferenceSignalId,
    string ReferenceDisplayName,
    string TargetSignalId,
    string TargetDisplayName,
    double DurationSeconds);

public sealed record InvestigationSpectrumEvidence(
    string EvidenceId,
    string EvidenceType,
    string Scope,
    int RequestedBinCount,
    int RequestedFftSize,
    int ActualFftLength,
    double FrequencyResolutionHz,
    string Window,
    string SpectrumType,
    string AmplitudeUnit,
    IReadOnlyList<InvestigationSpectrumSignalPair> SignalPairs,
    IReadOnlyList<InvestigationSpectrumFinding> Findings,
    IReadOnlyList<string> Limitations,
    InvestigationProvenanceSnapshot Provenance);

public sealed record InvestigationSpectrumSignalPair(
    string ReferenceSignalId,
    string ReferenceDisplayName,
    string TargetSignalId,
    string TargetDisplayName,
    double MaximumFrequencyHz);

public sealed record InvestigationSpectrumFinding(
    string SignalId,
    string RecordingRole,
    string Category,
    string Severity,
    string Label,
    string? Detail);

public sealed record InvestigationGroundedFindings(
    string SynthesisStatus,
    InvestigationFindingStatement? Answer,
    IReadOnlyList<InvestigationFindingStatement> KeyFindings,
    IReadOnlyList<InvestigationFindingStatement> Observed,
    IReadOnlyList<InvestigationFindingStatement> NextActions,
    IReadOnlyList<string> PrimaryEvidenceIds,
    IReadOnlyList<string> Limitations);

public sealed record InvestigationFindingStatement(
    string Text,
    IReadOnlyList<string> EvidenceIds);

public sealed record InvestigationReview(
    string Verdict,
    string? ReviewerNote,
    string AssessmentAgreement,
    string? AssessmentNote);

public sealed record RecordingPairSnapshot(
    string ReferenceRecordingId,
    string ReferenceFileName,
    string TargetRecordingId,
    string TargetFileName);

public sealed record InvestigationCompatibilityCheck(
    string Code,
    string Status,
    string Label,
    string Detail);

public sealed record InvestigationProvenanceSnapshot(
    string ContractVersion,
    string RecordingAAlgorithm,
    string RecordingAFingerprint,
    string RecordingBAlgorithm,
    string RecordingBFingerprint,
    string ImplementationId,
    string ImplementationVersion,
    string ApplicationBuildVersion,
    string DecoderId,
    string DecoderVersion,
    string ParameterFingerprint,
    string EvidenceFingerprint,
    IReadOnlyList<string> Limitations);

public sealed record InvestigationSession(
    string InvestigationId,
    long Revision,
    string Status,
    string Question,
    InvestigationRecording Reference,
    InvestigationRecording Target,
    InvestigationContext Context,
    InvestigationPlan? Plan,
    IReadOnlyList<InvestigationStepState> Steps,
    IReadOnlyList<InvestigationActivityEvent> Activity,
    IReadOnlyList<InvestigationEvidenceReference> EvidenceReferences,
    IReadOnlyList<string> Limitations,
    InvestigationCompatibilityEvidence? CompatibilityEvidence,
    InvestigationLevelDynamicsEvidence? LevelDynamicsEvidence,
    InvestigationWaveformEvidence? WaveformEvidence,
    InvestigationSpectrumEvidence? SpectrumEvidence,
    InvestigationGroundedFindings? GroundedFindings,
    InvestigationReview? Review);

public static class InvestigationVerdicts
{
    public const string Accept = "accept";
    public const string NeedsInvestigation = "needs_investigation";
    public const string Reject = "reject";
    public const string NoDecision = "no_decision";

    public static IReadOnlySet<string> Allowed { get; } =
        new HashSet<string>(
            [Accept, NeedsInvestigation, Reject, NoDecision],
            StringComparer.Ordinal);
}

public static class InvestigationAssessmentAgreements
{
    public const string NotReviewed = "not_reviewed";
    public const string Agree = "agree";
    public const string PartiallyAgree = "partially_agree";
    public const string Disagree = "disagree";

    public static IReadOnlySet<string> Allowed { get; } =
        new HashSet<string>(
            [NotReviewed, Agree, PartiallyAgree, Disagree],
            StringComparer.Ordinal);

    public static bool RequiresNote(string value) =>
        value is PartiallyAgree or Disagree;
}

public static class InvestigationStatuses
{
    public const string Draft = "draft";
    public const string PlanReady = "plan_ready";
    public const string Approved = "approved";
    public const string Running = "running";
    public const string AwaitingApproval = "awaiting_approval";
    public const string Completed = "completed";
    public const string Cancelled = "cancelled";
    public const string Failed = "failed";
}
