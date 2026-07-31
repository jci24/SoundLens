using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SoundLens.Api.Features.Import.Common;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;
using SoundLens.Api.Features.Investigations.Endpoints;
using SoundLens.Api.Features.Spectra.Common;
using SoundLens.Api.Features.Waveforms.Common;
using UglyToad.PdfPig;

namespace SoundLens.Tests;

public sealed class InvestigationCompatibilityLoopTests
{
    [Fact]
    public async Task ApprovedPlan_StreamsCompatibilityEvidenceWithoutPassFailVerdict()
    {
        await using var factory = CreateFactory(new FixedPlanGenerator());
        using var client = factory.CreateClient();
        var paths = await WritePairAsync(8, 16);

        try
        {
            var draft = await CreateDraftAsync(client, paths);
            var planResponse = await client.PostAsJsonAsync(
                "/api/investigations/current/plan",
                new { revision = draft.Revision });
            planResponse.EnsureSuccessStatusCode();
            var planned = (await planResponse.Content.ReadFromJsonAsync<InvestigationSession>())!;

            Assert.Equal(InvestigationStatuses.PlanReady, planned.Status);
            Assert.Equal(InvestigationPlanFactory.CapabilityId, Assert.Single(planned.Plan!.Steps).CapabilityId);
            Assert.True(planned.Plan.Steps[0].RequiresApproval);

            var approvalResponse = await client.PostAsJsonAsync(
                "/api/investigations/current/approve",
                new
                {
                    revision = planned.Revision,
                    planFingerprint = planned.Plan.Fingerprint
                });
            approvalResponse.EnsureSuccessStatusCode();
            var approved = (await approvalResponse.Content.ReadFromJsonAsync<InvestigationSession>())!;

            var runResponse = await client.PostAsJsonAsync(
                "/api/investigations/current/run",
                new
                {
                    revision = approved.Revision,
                    planFingerprint = approved.Plan!.Fingerprint
                });
            runResponse.EnsureSuccessStatusCode();
            Assert.Contains("text/event-stream", runResponse.Content.Headers.ContentType?.MediaType);
            var envelopes = ReadEnvelopes(await runResponse.Content.ReadAsStringAsync());
            var result = envelopes.Single(envelope => envelope.EventType == "result").Investigation!;

            Assert.Equal(InvestigationStatuses.AwaitingApproval, result.Status);
            Assert.Equal("E-01", Assert.Single(result.EvidenceReferences).EvidenceId);
            Assert.Equal("available", result.GroundedFindings!.SynthesisStatus);
            Assert.NotEmpty(result.GroundedFindings.Observed);
            Assert.All(
                new[] { result.GroundedFindings.Answer! }
                    .Concat(result.GroundedFindings.NextActions),
                finding => Assert.All(finding.EvidenceIds, evidenceId =>
                    Assert.Contains(result.EvidenceReferences, reference =>
                        reference.EvidenceId == evidenceId)));
            Assert.NotEmpty(result.GroundedFindings.KeyFindings);
            Assert.NotEmpty(result.GroundedFindings.PrimaryEvidenceIds);
            Assert.True(result.GroundedFindings.PrimaryEvidenceIds.Count <= 2);
            Assert.All(result.GroundedFindings.KeyFindings, finding =>
                Assert.Contains(result.GroundedFindings.Observed, observed =>
                    observed.Text == finding.Text && observed.EvidenceIds.SequenceEqual(finding.EvidenceIds)));
            Assert.Equal("comparison_integrity", result.CompatibilityEvidence!.EvidenceType);
            Assert.Equal("limited", result.CompatibilityEvidence.Status);
            Assert.Equal(
                "limited",
                result.CompatibilityEvidence.Checks.Single(check => check.Code == "SampleRate").Status);
            Assert.Equal(
                "unknown",
                result.CompatibilityEvidence.Checks.Single(check => check.Code == "Calibration").Status);
            Assert.Contains(result.CompatibilityEvidence.Limitations, limitation =>
                limitation.Contains("SPL", StringComparison.Ordinal));
            Assert.Contains(envelopes, envelope =>
                envelope.EventType == "activity" && envelope.Activity?.Status == "running");
            Assert.Contains(envelopes, envelope =>
                envelope.EventType == "activity" && envelope.Activity?.EvidenceIds.Contains("E-01") == true);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task Approval_FailsClosedForStaleRevisionOrFingerprint()
    {
        await using var factory = CreateFactory(new FixedPlanGenerator());
        using var client = factory.CreateClient();
        var paths = await WritePairAsync(8, 8);

        try
        {
            var draft = await CreateDraftAsync(client, paths);
            var planned = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/plan",
                new { revision = draft.Revision });

            var stale = await client.PostAsJsonAsync(
                "/api/investigations/current/approve",
                new
                {
                    revision = draft.Revision,
                    planFingerprint = planned.Plan!.Fingerprint
                });
            var wrongFingerprint = await client.PostAsJsonAsync(
                "/api/investigations/current/approve",
                new
                {
                    revision = planned.Revision,
                    planFingerprint = "sha256:wrong"
                });

            Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
            Assert.Equal(HttpStatusCode.Conflict, wrongFingerprint.StatusCode);
            var current = await client.GetFromJsonAsync<InvestigationSession>(
                "/api/investigations/current");
            Assert.Equal(InvestigationStatuses.PlanReady, current!.Status);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task PlanMutationEndpoint_IsNotAvailable()
    {
        await using var factory = CreateFactory(new FixedPlanGenerator());
        using var client = factory.CreateClient();
        var paths = await WritePairAsync(8, 8);

        try
        {
            var draft = await CreateDraftAsync(client, paths);
            var planned = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/plan",
                new { revision = draft.Revision });

            var response = await client.PutAsJsonAsync(
                "/api/investigations/current/plan",
                new
                {
                    revision = planned.Revision,
                    planFingerprint = planned.Plan!.Fingerprint,
                    capabilityIds = new[] { "comparison_integrity", "waveform" }
                });

            Assert.Equal(HttpStatusCode.MethodNotAllowed, response.StatusCode);
            var current = await client.GetFromJsonAsync<InvestigationSession>(
                "/api/investigations/current");
            Assert.Equal(planned.Plan.Fingerprint, current!.Plan!.Fingerprint);
            Assert.Single(current.Plan.Steps);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task AiSelectedLevelDynamics_ProducesBackendOwnedE02()
    {
        await using var factory = CreateFactory(
            new FixedPlanGenerator(InvestigationPlanFactory.LevelDynamicsCapabilityId));
        using var client = factory.CreateClient();
        var paths = await WritePairAsync(16, 16);

        try
        {
            var draft = await CreateDraftAsync(client, paths);
            var planned = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/plan",
                new { revision = draft.Revision });
            Assert.Equal(2, planned.Plan!.Steps.Count);

            var approved = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/approve",
                new
                {
                    revision = planned.Revision,
                    planFingerprint = planned.Plan.Fingerprint
                });
            var runResponse = await client.PostAsJsonAsync(
                "/api/investigations/current/run",
                new
                {
                    revision = approved.Revision,
                    planFingerprint = approved.Plan!.Fingerprint
                });
            runResponse.EnsureSuccessStatusCode();
            var result = ReadEnvelopes(await runResponse.Content.ReadAsStringAsync())
                .Single(envelope => envelope.EventType == "result").Investigation!;

            Assert.Equal(["E-01", "E-02"], result.EvidenceReferences.Select(item => item.EvidenceId));
            Assert.NotNull(result.LevelDynamicsEvidence);
            Assert.Equal("compare_a_minus_compare_b", result.LevelDynamicsEvidence.DifferenceConvention);
            Assert.Equal(4, result.LevelDynamicsEvidence.AggregateMetrics.Count);
            Assert.Equal("completed", result.Steps[1].Status);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task AiSelectedWaveform_ProducesDescriptorAndRestorableBackendBins()
    {
        await using var factory = CreateFactory(
            new FixedPlanGenerator(InvestigationPlanFactory.WaveformCapabilityId));
        using var client = factory.CreateClient();
        var paths = await WritePairAsync(16, 16);

        try
        {
            var draft = await CreateDraftAsync(client, paths);
            var planned = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/plan",
                new { revision = draft.Revision });
            var approved = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/approve",
                new
                {
                    revision = planned.Revision,
                    planFingerprint = planned.Plan!.Fingerprint
                });
            var runResponse = await client.PostAsJsonAsync(
                "/api/investigations/current/run",
                new
                {
                    revision = approved.Revision,
                    planFingerprint = approved.Plan!.Fingerprint
                });
            runResponse.EnsureSuccessStatusCode();
            var result = ReadEnvelopes(await runResponse.Content.ReadAsStringAsync())
                .Single(envelope => envelope.EventType == "result").Investigation!;

            Assert.Equal(["E-01", "E-03"], result.EvidenceReferences.Select(item => item.EvidenceId));
            var waveformEvidence = Assert.IsType<InvestigationWaveformEvidence>(result.WaveformEvidence);
            Assert.Equal(WaveformOptions.DefaultBinCount, waveformEvidence.BinCount);
            var pair = Assert.Single(waveformEvidence.SignalPairs);
            Assert.DoesNotContain(
                result.WaveformEvidence.GetType().GetProperties(),
                property => property.Name.Contains("Bins", StringComparison.Ordinal));

            var waveformResponse = await client.PostAsJsonAsync(
                "/api/waveforms/time",
                new
                {
                    binCount = waveformEvidence.BinCount,
                    signalIds = new[] { pair.ReferenceSignalId, pair.TargetSignalId }
                });
            waveformResponse.EnsureSuccessStatusCode();
            var denseEvidence = (await waveformResponse.Content.ReadFromJsonAsync<TimeWaveformResponse>())!;

            Assert.Equal(WaveformOptions.DefaultBinCount, denseEvidence.RequestedBinCount);
            Assert.Equal(
                [pair.ReferenceSignalId, pair.TargetSignalId],
                denseEvidence.SelectedSignals.Select(signal => signal.SignalId));
            Assert.All(denseEvidence.SelectedSignals, signal => Assert.NotEmpty(signal.Bins));
            Assert.Equal("completed", result.Steps.Single(step =>
                step.StepId == result.Plan!.Steps.Single(planStep =>
                    planStep.CapabilityId == InvestigationPlanFactory.WaveformCapabilityId).StepId).Status);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task AiSelectedSpectrum_ProducesDescriptorAndRestorableBackendPoints()
    {
        await using var factory = CreateFactory(
            new FixedPlanGenerator(InvestigationPlanFactory.SpectrumCapabilityId));
        using var client = factory.CreateClient();
        var paths = await WritePairAsync(8192, 8192, 4096);

        try
        {
            var draft = await CreateDraftAsync(client, paths);
            var planned = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/plan",
                new { revision = draft.Revision });
            var approved = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/approve",
                new
                {
                    revision = planned.Revision,
                    planFingerprint = planned.Plan!.Fingerprint
                });
            var runResponse = await client.PostAsJsonAsync(
                "/api/investigations/current/run",
                new
                {
                    revision = approved.Revision,
                    planFingerprint = approved.Plan!.Fingerprint
                });
            runResponse.EnsureSuccessStatusCode();
            var result = ReadEnvelopes(await runResponse.Content.ReadAsStringAsync())
                .Single(envelope => envelope.EventType == "result").Investigation!;

            Assert.Equal(["E-01", "E-04"], result.EvidenceReferences.Select(item => item.EvidenceId));
            var spectrumEvidence = Assert.IsType<InvestigationSpectrumEvidence>(result.SpectrumEvidence);
            Assert.Equal(4096, spectrumEvidence.RequestedFftSize);
            Assert.Equal(4096, spectrumEvidence.ActualFftLength);
            Assert.Equal(2049, spectrumEvidence.RequestedBinCount);
            var pair = Assert.Single(spectrumEvidence.SignalPairs);
            Assert.DoesNotContain(
                result.SpectrumEvidence.GetType().GetProperties(),
                property => property.Name.Contains("Points", StringComparison.Ordinal));

            var spectrumResponse = await client.PostAsJsonAsync(
                "/api/spectra/frequency",
                new
                {
                    binCount = spectrumEvidence.RequestedBinCount,
                    fftSize = spectrumEvidence.RequestedFftSize,
                    signalIds = new[] { pair.ReferenceSignalId, pair.TargetSignalId }
                });
            spectrumResponse.EnsureSuccessStatusCode();
            var denseEvidence = (await spectrumResponse.Content.ReadFromJsonAsync<FrequencySpectrumResponse>())!;

            Assert.Equal(4096, denseEvidence.Analysis.FftLength);
            Assert.Equal(
                [pair.ReferenceSignalId, pair.TargetSignalId],
                denseEvidence.SelectedSignals.Select(signal => signal.SignalId));
            Assert.All(denseEvidence.SelectedSignals, signal => Assert.Equal(2049, signal.Points.Count));
            Assert.Equal("completed", result.Steps.Single(step =>
                step.StepId == result.Plan!.Steps.Single(planStep =>
                    planStep.CapabilityId == InvestigationPlanFactory.SpectrumCapabilityId).StepId).Status);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task PlanGeneration_ReportsMissingAiConfiguration()
    {
        await using var factory = CreateFactory(new MissingPlanGenerator());
        using var client = factory.CreateClient();
        var paths = await WritePairAsync(8, 8);

        try
        {
            var draft = await CreateDraftAsync(client, paths);
            var response = await client.PostAsJsonAsync(
                "/api/investigations/current/plan",
                new { revision = draft.Revision });

            Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
            Assert.Contains("API key", await response.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
            var current = await client.GetFromJsonAsync<InvestigationSession>(
                "/api/investigations/current");
            Assert.Equal(InvestigationStatuses.Draft, current!.Status);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task InvalidSynthesis_PreservesDeterministicFindingsAndExplicitLimitation()
    {
        await using var factory = CreateFactory(
            new FixedPlanGenerator(),
            new InvalidSynthesisService());
        using var client = factory.CreateClient();
        var paths = await WritePairAsync(8, 8);

        try
        {
            var draft = await CreateDraftAsync(client, paths);
            var planned = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/plan",
                new { revision = draft.Revision });
            var approved = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/approve",
                new
                {
                    revision = planned.Revision,
                    planFingerprint = planned.Plan!.Fingerprint
                });
            var runResponse = await client.PostAsJsonAsync(
                "/api/investigations/current/run",
                new
                {
                    revision = approved.Revision,
                    planFingerprint = approved.Plan!.Fingerprint
                });
            runResponse.EnsureSuccessStatusCode();
            var result = ReadEnvelopes(await runResponse.Content.ReadAsStringAsync())
                .Single(envelope => envelope.EventType == "result").Investigation!;

            Assert.Equal(InvestigationStatuses.AwaitingApproval, result.Status);
            Assert.Equal("unavailable", result.GroundedFindings!.SynthesisStatus);
            Assert.NotEmpty(result.GroundedFindings.Observed);
            Assert.Null(result.GroundedFindings.Answer);
            Assert.Empty(result.GroundedFindings.KeyFindings);
            Assert.Empty(result.GroundedFindings.PrimaryEvidenceIds);
            Assert.Single(result.GroundedFindings.NextActions);
            Assert.Contains(result.Limitations, limitation =>
                limitation.Contains("AI answer", StringComparison.Ordinal));
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task EngineerReview_AndExports_ReconstructCurrentEvidence()
    {
        await using var factory = CreateFactory(new FixedPlanGenerator());
        using var client = factory.CreateClient();
        var paths = await WritePairAsync(16, 16);

        try
        {
            var draft = await CreateDraftAsync(client, paths);
            var planned = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/plan",
                new { revision = draft.Revision });
            var approved = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/approve",
                new
                {
                    revision = planned.Revision,
                    planFingerprint = planned.Plan!.Fingerprint
                });
            var runResponse = await client.PostAsJsonAsync(
                "/api/investigations/current/run",
                new
                {
                    revision = approved.Revision,
                    planFingerprint = approved.Plan!.Fingerprint
                });
            runResponse.EnsureSuccessStatusCode();
            var awaitingReview = ReadEnvelopes(await runResponse.Content.ReadAsStringAsync())
                .Single(envelope => envelope.EventType == "result").Investigation!;

            var noDecisionExport = await client.GetFromJsonAsync<InvestigationMarkdownExportResponse>(
                "/api/investigations/current/export/markdown");
            Assert.Contains("- Decision: No decision", noDecisionExport!.Markdown);
            Assert.Contains("### E-01 — Comparison integrity", noDecisionExport.Markdown);
            Assert.Contains("AI selected, backend rendered", noDecisionExport.Markdown);
            Assert.Contains("### Key findings — AI ordered, deterministic text", noDecisionExport.Markdown);
            Assert.Contains("### Primary evidence — ordinal selection, no score", noDecisionExport.Markdown);

            var invalidReview = await client.PutAsJsonAsync(
                "/api/investigations/current/review",
                new
                {
                    revision = awaitingReview.Revision,
                    verdict = "pass",
                    reviewerNote = "Invalid automatic outcome."
                });
            Assert.Equal(HttpStatusCode.BadRequest, invalidReview.StatusCode);

            var incompleteAssessmentReview = await client.PutAsJsonAsync(
                "/api/investigations/current/review",
                new
                {
                    revision = awaitingReview.Revision,
                    verdict = InvestigationVerdicts.NoDecision,
                    reviewerNote = (string?)null,
                    assessmentAgreement = InvestigationAssessmentAgreements.PartiallyAgree,
                    assessmentNote = ""
                });
            Assert.Equal(HttpStatusCode.BadRequest, incompleteAssessmentReview.StatusCode);

            var reviewed = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/review",
                new
                {
                    revision = awaitingReview.Revision,
                    verdict = InvestigationVerdicts.Accept,
                    reviewerNote = "Reviewed against the external release criterion.",
                    assessmentAgreement = InvestigationAssessmentAgreements.Agree,
                    assessmentNote = (string?)null
                },
                HttpMethod.Put);
            Assert.Equal(InvestigationStatuses.Completed, reviewed.Status);
            Assert.Equal(InvestigationVerdicts.Accept, reviewed.Review!.Verdict);
            Assert.Equal(InvestigationAssessmentAgreements.Agree, reviewed.Review.AssessmentAgreement);

            var staleReview = await client.PutAsJsonAsync(
                "/api/investigations/current/review",
                new
                {
                    revision = awaitingReview.Revision,
                    verdict = InvestigationVerdicts.Reject,
                    reviewerNote = "Stale."
                });
            Assert.Equal(HttpStatusCode.Conflict, staleReview.StatusCode);

            var markdown = await client.GetFromJsonAsync<InvestigationMarkdownExportResponse>(
                "/api/investigations/current/export/markdown");
            Assert.Contains("- Decision: Accept", markdown!.Markdown);
            Assert.Contains("- AI-assessment agreement: Agree", markdown.Markdown);
            Assert.Contains("Reviewed against the external release criterion.", markdown.Markdown);
            Assert.Contains(reviewed.Plan!.Fingerprint, markdown.Markdown);
            Assert.All(reviewed.EvidenceReferences, reference =>
                Assert.Contains(reference.ProvenanceFingerprint, markdown.Markdown));

            var pdfResponse = await client.GetAsync("/api/investigations/current/export/pdf");
            pdfResponse.EnsureSuccessStatusCode();
            Assert.Equal("application/pdf", pdfResponse.Content.Headers.ContentType?.MediaType);
            var pdf = await pdfResponse.Content.ReadAsByteArrayAsync();
            using var document = PdfDocument.Open(pdf);
            var text = string.Join("\n", document.GetPages().Select(page => page.Text));
            var compactText = text.Replace(" ", string.Empty, StringComparison.Ordinal);
            Assert.Contains("SoundLensaudio-verificationinvestigation", compactText);
            Assert.Contains("Verdict:Accept", compactText);
            Assert.Contains("E-01", compactText);
            Assert.Contains("Reviewedagainsttheexternalreleasecriterion.", compactText);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task OptionalSpectrumFailure_PreservesCompletedEvidenceAndMarksStepSkipped()
    {
        await using var factory = CreateFactory(
            new FixedPlanGenerator(InvestigationPlanFactory.SpectrumCapabilityId),
            configure: services =>
            {
                services.RemoveAll<ISpectrumService>();
                services.AddSingleton<ISpectrumService, FailingSpectrumService>();
            });
        using var client = factory.CreateClient();
        var paths = await WritePairAsync(8192, 8192, 4096);

        try
        {
            var draft = await CreateDraftAsync(client, paths);
            var planned = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/plan",
                new { revision = draft.Revision });
            var approved = await PostAndReadAsync<InvestigationSession>(
                client,
                "/api/investigations/current/approve",
                new
                {
                    revision = planned.Revision,
                    planFingerprint = planned.Plan!.Fingerprint
                });
            var runResponse = await client.PostAsJsonAsync(
                "/api/investigations/current/run",
                new
                {
                    revision = approved.Revision,
                    planFingerprint = approved.Plan!.Fingerprint
                });
            runResponse.EnsureSuccessStatusCode();
            var result = ReadEnvelopes(await runResponse.Content.ReadAsStringAsync())
                .Single(envelope => envelope.EventType == "result").Investigation!;

            Assert.Equal(InvestigationStatuses.AwaitingApproval, result.Status);
            Assert.Equal("E-01", Assert.Single(result.EvidenceReferences).EvidenceId);
            Assert.Null(result.SpectrumEvidence);
            Assert.Equal("skipped", result.Steps.Single(step =>
                step.StepId == result.Plan!.Steps.Single(planStep =>
                    planStep.CapabilityId == InvestigationPlanFactory.SpectrumCapabilityId).StepId).Status);
            Assert.Contains(result.Limitations, limitation =>
                limitation.Contains("could not be produced safely", StringComparison.Ordinal));
            Assert.NotEmpty(result.GroundedFindings!.Observed);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    private static WebApplicationFactory<Program> CreateFactory(
        IInvestigationPlanGenerator generator,
        IInvestigationSynthesisService? synthesisService = null,
        Action<IServiceCollection>? configure = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IInvestigationPlanGenerator>();
                services.AddSingleton(generator);
                services.RemoveAll<IInvestigationSynthesisService>();
                services.AddSingleton(synthesisService ?? new FixedSynthesisService());
                configure?.Invoke(services);
            });
        });

    private static async Task<InvestigationSession> CreateDraftAsync(
        HttpClient client,
        IReadOnlyList<string> paths)
    {
        var import = await PostAndReadAsync<ImportFilesResponse>(
            client,
            "/api/import",
            new { filePaths = paths });
        return await PostAndReadAsync<InvestigationSession>(
            client,
            "/api/investigations/current",
            new
            {
                question = "Can the target be compared safely with the reference?",
                referenceRecordingId = import.SucceededFiles[0].RecordingId,
                targetRecordingId = import.SucceededFiles[1].RecordingId
            },
            HttpMethod.Put);
    }

    private static async Task<T> PostAndReadAsync<T>(
        HttpClient client,
        string url,
        object body,
        HttpMethod? method = null)
    {
        using var request = new HttpRequestMessage(method ?? HttpMethod.Post, url)
        {
            Content = JsonContent.Create(body)
        };
        using var response = await client.SendAsync(request);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<T>())!;
    }

    private static IReadOnlyList<InvestigationRunEnvelope> ReadEnvelopes(string content) =>
        content
            .Split("\n\n", StringSplitOptions.RemoveEmptyEntries)
            .Select(block => block
                .Split('\n')
                .Where(line => line.StartsWith("data:", StringComparison.Ordinal))
                .Select(line => line[5..].TrimStart())
                .FirstOrDefault())
            .Where(json => !string.IsNullOrWhiteSpace(json))
            .Select(json => JsonSerializer.Deserialize<InvestigationRunEnvelope>(
                json!,
                new JsonSerializerOptions(JsonSerializerDefaults.Web))!)
            .ToArray();

    private static async Task<string[]> WritePairAsync(
        int sampleRateA,
        int sampleRateB,
        int sampleCount = 4)
    {
        var paths = new[]
        {
            Path.Combine(Path.GetTempPath(), $"soundlens-loop-reference-{Guid.NewGuid():N}.wav"),
            Path.Combine(Path.GetTempPath(), $"soundlens-loop-target-{Guid.NewGuid():N}.wav")
        };
        await File.WriteAllBytesAsync(paths[0], CreateMono16BitWav(sampleRateA, sampleCount));
        await File.WriteAllBytesAsync(paths[1], CreateMono16BitWav(sampleRateB, sampleCount));
        return paths;
    }

    private static byte[] CreateMono16BitWav(int sampleRate, int sampleCount)
    {
        short[] samples = sampleCount == 4
            ? [1000, -1000, 1000, -1000]
            : Enumerable.Range(0, sampleCount)
                .Select(index => (short)(Math.Sin(2 * Math.PI * 512 * index / sampleRate) * 10_000))
                .ToArray();
        const short channels = 1;
        const short bitsPerSample = 16;
        const short blockAlign = channels * bitsPerSample / 8;
        var dataSize = samples.Length * blockAlign;
        using var stream = new MemoryStream();
        using var writer = new BinaryWriter(stream);
        writer.Write("RIFF"u8.ToArray());
        writer.Write(36 + dataSize);
        writer.Write("WAVE"u8.ToArray());
        writer.Write("fmt "u8.ToArray());
        writer.Write(16);
        writer.Write((short)1);
        writer.Write(channels);
        writer.Write(sampleRate);
        writer.Write(sampleRate * blockAlign);
        writer.Write(blockAlign);
        writer.Write(bitsPerSample);
        writer.Write("data"u8.ToArray());
        writer.Write(dataSize);
        foreach (var sample in samples) writer.Write(sample);
        writer.Flush();
        return stream.ToArray();
    }

    private static void DeleteFiles(IEnumerable<string> paths)
    {
        foreach (var path in paths) File.Delete(path);
    }

    private sealed class FixedPlanGenerator : IInvestigationPlanGenerator
    {
        private readonly IReadOnlyList<string> capabilityIds;

        public FixedPlanGenerator(params string[] optionalCapabilityIds)
        {
            capabilityIds =
            [
                InvestigationPlanFactory.CompatibilityCapabilityId,
                .. optionalCapabilityIds
            ];
        }

        public Task<GeneratedInvestigationPlan> GenerateAsync(
            InvestigationSession investigation,
            CancellationToken ct) =>
            Task.FromResult(new GeneratedInvestigationPlan(
                "Establish whether the target and reference are structurally comparable.",
                "Check comparison integrity",
                "Review sample rate, time scope, channel alignment, calibration state, and provenance.",
                capabilityIds,
                ["No acceptance threshold was supplied."]));
    }

    private sealed class MissingPlanGenerator : IInvestigationPlanGenerator
    {
        public Task<GeneratedInvestigationPlan> GenerateAsync(
            InvestigationSession investigation,
            CancellationToken ct) =>
            throw new InvalidOperationException("OpenAI API key is not configured.");
    }

    private sealed class FixedSynthesisService : IInvestigationSynthesisService
    {
        public Task<GeneratedInvestigationSynthesis> SynthesizeAsync(
            InvestigationSession investigation,
            IReadOnlyList<InvestigationFindingStatement> observations,
            CancellationToken ct)
        {
            var evidenceIds = investigation.EvidenceReferences
                .Select(reference => reference.EvidenceId)
                .ToArray();
            return Task.FromResult(new GeneratedInvestigationSynthesis(
                new InvestigationFindingStatement(
                    "The measured evidence is suitable for bounded engineer review.",
                    evidenceIds),
                [0],
                [new InvestigationFindingStatement(
                    "Review the cited evidence and its limitations before deciding.",
                    evidenceIds)]));
        }
    }

    private sealed class InvalidSynthesisService : IInvestigationSynthesisService
    {
        public Task<GeneratedInvestigationSynthesis> SynthesizeAsync(
            InvestigationSession investigation,
            IReadOnlyList<InvestigationFindingStatement> observations,
            CancellationToken ct) =>
            throw new InvalidDataException("The synthesis cited evidence outside the current run.");
    }

    private sealed class FailingSpectrumService : ISpectrumService
    {
        public FrequencySpectrumResponse BuildFrequencySpectra(
            IReadOnlyList<ImportedFileSummary> files,
            int requestedBinCount,
            int? explicitFftSize,
            IReadOnlyList<string>? selectedSignalIds,
            double? startTimeSeconds,
            double? endTimeSeconds,
            CancellationToken cancellationToken) =>
            throw new InvalidOperationException("Test-only optional spectrum failure.");
    }
}
