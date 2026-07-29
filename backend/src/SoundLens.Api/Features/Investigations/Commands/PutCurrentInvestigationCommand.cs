using FastEndpoints;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Commands;

public sealed record PutCurrentInvestigationCommand(
    string Question,
    string ReferenceRecordingId,
    string TargetRecordingId,
    string? Product,
    string? Build,
    string? Firmware,
    string? TestCondition,
    string? AcceptanceCriterion) : ICommand<InvestigationSession>;
