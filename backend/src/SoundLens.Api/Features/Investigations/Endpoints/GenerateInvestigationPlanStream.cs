using System.Threading.Channels;
using FastEndpoints;
using FluentValidation;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class GenerateInvestigationPlanStream
    : Endpoint<GenerateInvestigationPlanCommand>
{
    public override void Configure()
    {
        Post("/current/plan/stream");
        Group<InvestigationGroup>();
        Validator<GenerateInvestigationPlanStreamValidator>();
        Summary(summary =>
        {
            summary.Summary = "Generate a bounded investigation plan with public progress.";
            summary.Description = "Streams closed preparation phases and the validated plan without exposing model reasoning.";
        });
    }

    public override async Task HandleAsync(GenerateInvestigationPlanCommand req, CancellationToken ct)
    {
        HttpContext.Response.OnStarting(() =>
        {
            HttpContext.Response.Headers.CacheControl = "no-store";
            return Task.CompletedTask;
        });
        HttpContext.Response.Headers.Append("X-Accel-Buffering", "no");

        var channel = Channel.CreateUnbounded<InvestigationRunEnvelope>(
            new UnboundedChannelOptions { SingleReader = true, SingleWriter = true });
        _ = ProduceAsync(req, channel.Writer, ct);
        await Send.EventStreamAsync("investigation-plan", channel.Reader.ReadAllAsync(ct), ct);
    }

    private static async Task ProduceAsync(
        GenerateInvestigationPlanCommand command,
        ChannelWriter<InvestigationRunEnvelope> writer,
        CancellationToken ct)
    {
        try
        {
            await writer.WriteAsync(Activity(1,
                "Read the bounded engineering context.",
                "Resolving the question, recording metadata, and supplied test context."), ct);
            await writer.WriteAsync(Activity(2,
                "Request a bounded capability selection.",
                "Matching the question to backend-validated evidence capabilities."), ct);

            var result = await command.ExecuteAsync(ct);
            await writer.WriteAsync(Activity(3,
                "Prepare the engineer approval contract.",
                "Validated capability policy, revision, and plan fingerprint."), ct);
            await writer.WriteAsync(new InvestigationRunEnvelope("result", Investigation: result), ct);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // Client cancellation closes the stream.
        }
        catch (Exception exception) when (exception is InvestigationStateException or InvalidOperationException or InvalidDataException)
        {
            if (!ct.IsCancellationRequested)
            {
                await writer.WriteAsync(new InvestigationRunEnvelope("error", Message: exception.Message), ct);
            }
        }
        finally
        {
            writer.TryComplete();
        }
    }

    private static InvestigationRunEnvelope Activity(int sequence, string intent, string action) =>
        new(
            "activity",
            Activity: new InvestigationActivityEvent(sequence, intent, action, "running", [], []));

    private sealed class GenerateInvestigationPlanStreamValidator
        : Validator<GenerateInvestigationPlanCommand>
    {
        public GenerateInvestigationPlanStreamValidator()
        {
            RuleFor(command => command.Revision).GreaterThan(0);
        }
    }
}
