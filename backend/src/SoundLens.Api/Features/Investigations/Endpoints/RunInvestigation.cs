using System.Threading.Channels;
using FastEndpoints;
using FluentValidation;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class RunInvestigation(
    InvestigationCompatibilityExecutor executor) : Endpoint<RunInvestigationCommand>
{
    public override void Configure()
    {
        Post("/current/run");
        Group<InvestigationGroup>();
        Validator<RunInvestigationValidator>();
        Summary(summary =>
        {
            summary.Summary = "Execute the approved compatibility investigation.";
            summary.Description = "Streams public activity and one final backend-owned investigation snapshot.";
        });
    }

    public override async Task HandleAsync(RunInvestigationCommand req, CancellationToken ct)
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
        await Send.EventStreamAsync("investigation-run", channel.Reader.ReadAllAsync(ct), ct);
    }

    private async Task ProduceAsync(
        RunInvestigationCommand command,
        ChannelWriter<InvestigationRunEnvelope> writer,
        CancellationToken ct)
    {
        try
        {
            var result = await executor.ExecuteAsync(
                command.Revision,
                command.PlanFingerprint,
                activity => writer.TryWrite(new InvestigationRunEnvelope("activity", Activity: activity)),
                ct);
            await writer.WriteAsync(new InvestigationRunEnvelope("result", Investigation: result), ct);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // Client cancellation closes the stream; the executor records cancelled state.
        }
        catch (InvestigationStateException exception)
        {
            if (!ct.IsCancellationRequested)
            {
                await writer.WriteAsync(new InvestigationRunEnvelope("error", Message: exception.Message), ct);
            }
        }
        catch
        {
            if (!ct.IsCancellationRequested)
            {
                await writer.WriteAsync(new InvestigationRunEnvelope(
                    "error",
                    Message: "Compatibility execution failed before validated evidence was produced."), ct);
            }
        }
        finally
        {
            writer.TryComplete();
        }
    }

    private sealed class RunInvestigationValidator : Validator<RunInvestigationCommand>
    {
        public RunInvestigationValidator()
        {
            RuleFor(command => command.Revision).GreaterThan(0);
            RuleFor(command => command.PlanFingerprint)
                .NotEmpty()
                .MaximumLength(80);
        }
    }
}

public sealed record InvestigationRunEnvelope(
    string EventType,
    InvestigationActivityEvent? Activity = null,
    InvestigationSession? Investigation = null,
    string? Message = null);
