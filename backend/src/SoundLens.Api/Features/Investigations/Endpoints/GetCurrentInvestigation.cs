using FastEndpoints;
using SoundLens.Api.Features.Import.Common;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class GetCurrentInvestigation(
    IInvestigationSessionStore investigationStore,
    IImportedFileStore importedFileStore) : EndpointWithoutRequest<InvestigationSession>
{
    public override void Configure()
    {
        Get("/current");
        Group<InvestigationGroup>();
        Summary(summary =>
        {
            summary.Summary = "Get the current temporary investigation.";
            summary.Description = "Returns the current draft only while both referenced recordings remain in the active import session.";
        });
    }

    public override async Task HandleAsync(CancellationToken ct)
    {
        var current = investigationStore.Current;
        if (current is null)
        {
            await Send.NotFoundAsync(ct);
            return;
        }

        var referenceExists = importedFileStore.GetByRecordingId(current.Reference.RecordingId) is not null;
        var targetExists = importedFileStore.GetByRecordingId(current.Target.RecordingId) is not null;
        if (!referenceExists || !targetExists)
        {
            investigationStore.Clear();
            await Send.NotFoundAsync(ct);
            return;
        }

        await Send.OkAsync(current, ct);
    }
}
