using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using SoundLens.Api.Features.Import.Common;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Tests;

public sealed class InvestigationEndpointTests
{
    [Fact]
    public async Task GET_CurrentInvestigation_ReturnsNotFoundWithoutDraft()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/investigations/current");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task PUT_CurrentInvestigation_StoresAndRestoresResolvedWavDraft()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();
        var paths = await WritePairAsync("draft");

        try
        {
            var imported = await ImportAsync(client, paths);

            var response = await client.PutAsJsonAsync("/api/investigations/current", new
            {
                question = "  Did the target output change?  ",
                referenceRecordingId = imported.SucceededFiles[0].RecordingId,
                targetRecordingId = imported.SucceededFiles[1].RecordingId,
                product = "  Voice Processor XR-2  ",
                build = "417",
                firmware = "4.17.0",
                testCondition = "Café noise",
                acceptanceCriterion = (string?)null,
            });

            response.EnsureSuccessStatusCode();
            var created = await response.Content.ReadFromJsonAsync<InvestigationSession>();
            Assert.NotNull(created);
            Assert.Matches("^inv_v1_[0-9a-f]{24}$", created.InvestigationId);
            Assert.Equal(1, created.Revision);
            Assert.Equal("draft", created.Status);
            Assert.Equal("Did the target output change?", created.Question);
            Assert.Equal("Voice Processor XR-2", created.Context.Product);
            Assert.Null(created.Context.AcceptanceCriterion);
            Assert.Equal(imported.SucceededFiles[0].RecordingId, created.Reference.RecordingId);
            Assert.Equal(Path.GetFileName(paths[0]), created.Reference.FileName);
            Assert.Equal(8, created.Reference.SampleRate);
            Assert.Equal(1, created.Reference.Channels);

            var restored = await client.GetFromJsonAsync<InvestigationSession>("/api/investigations/current");
            Assert.NotNull(restored);
            Assert.Equal(created.InvestigationId, restored.InvestigationId);
            Assert.Equal(created.Revision, restored.Revision);
            Assert.Equal(created.Question, restored.Question);
            Assert.Equal(created.Reference, restored.Reference);
            Assert.Equal(created.Target, restored.Target);
            Assert.Empty(restored.Steps);
            Assert.Empty(restored.Activity);
            Assert.Empty(restored.EvidenceReferences);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task PUT_CurrentInvestigation_RejectsSameOrMissingRecording()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();
        var paths = await WritePairAsync("invalid");

        try
        {
            var imported = await ImportAsync(client, paths);
            var recordingId = imported.SucceededFiles[0].RecordingId;

            var sameResponse = await client.PutAsJsonAsync("/api/investigations/current", new
            {
                question = "Compare these files",
                referenceRecordingId = recordingId,
                targetRecordingId = recordingId,
            });
            var missingResponse = await client.PutAsJsonAsync("/api/investigations/current", new
            {
                question = "Compare these files",
                referenceRecordingId = recordingId,
                targetRecordingId = "missing-recording",
            });
            var blankQuestionResponse = await client.PutAsJsonAsync("/api/investigations/current", new
            {
                question = "   ",
                referenceRecordingId = imported.SucceededFiles[0].RecordingId,
                targetRecordingId = imported.SucceededFiles[1].RecordingId,
            });
            var oversizedContextResponse = await client.PutAsJsonAsync("/api/investigations/current", new
            {
                question = "Compare these files",
                referenceRecordingId = imported.SucceededFiles[0].RecordingId,
                targetRecordingId = imported.SucceededFiles[1].RecordingId,
                product = new string('x', 201),
            });

            Assert.Equal(HttpStatusCode.BadRequest, sameResponse.StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, missingResponse.StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, blankQuestionResponse.StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, oversizedContextResponse.StatusCode);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    [Fact]
    public async Task GET_CurrentInvestigation_InvalidatesDraftAfterImportReplacement()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();
        var firstPaths = await WritePairAsync("first");
        var replacementPaths = await WritePairAsync("replacement");

        try
        {
            var imported = await ImportAsync(client, firstPaths);
            var createResponse = await client.PutAsJsonAsync("/api/investigations/current", new
            {
                question = "Compare these files",
                referenceRecordingId = imported.SucceededFiles[0].RecordingId,
                targetRecordingId = imported.SucceededFiles[1].RecordingId,
            });
            createResponse.EnsureSuccessStatusCode();

            await ImportAsync(client, replacementPaths);

            var response = await client.GetAsync("/api/investigations/current");
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
            Assert.Null(factory.Services.GetRequiredService<IInvestigationSessionStore>().Current);
        }
        finally
        {
            DeleteFiles(firstPaths);
            DeleteFiles(replacementPaths);
        }
    }

    [Fact]
    public async Task PUT_CurrentInvestigation_RejectsUnreadableWavMetadata()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();
        var paths = await WritePairAsync("malformed");
        await File.WriteAllTextAsync(paths[0], "not a RIFF/WAVE file");

        try
        {
            var imported = await ImportAsync(client, paths);

            var response = await client.PutAsJsonAsync("/api/investigations/current", new
            {
                question = "Compare these files",
                referenceRecordingId = imported.SucceededFiles[0].RecordingId,
                targetRecordingId = imported.SucceededFiles[1].RecordingId,
            });

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }
        finally
        {
            DeleteFiles(paths);
        }
    }

    private static async Task<ImportFilesResponse> ImportAsync(HttpClient client, IReadOnlyList<string> paths)
    {
        var response = await client.PostAsJsonAsync("/api/import", new { filePaths = paths });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<ImportFilesResponse>())!;
    }

    private static async Task<string[]> WritePairAsync(string label)
    {
        var paths = new[]
        {
            Path.Combine(Path.GetTempPath(), $"soundlens-investigation-{label}-reference-{Guid.NewGuid():N}.wav"),
            Path.Combine(Path.GetTempPath(), $"soundlens-investigation-{label}-target-{Guid.NewGuid():N}.wav"),
        };
        await File.WriteAllBytesAsync(paths[0], CreateMono16BitWav(8, [1000, -1000, 1000, -1000]));
        await File.WriteAllBytesAsync(paths[1], CreateMono16BitWav(8, [900, -900, 900, -900]));
        return paths;
    }

    private static void DeleteFiles(IEnumerable<string> paths)
    {
        foreach (var path in paths)
        {
            File.Delete(path);
        }
    }

    private static byte[] CreateMono16BitWav(int sampleRate, IReadOnlyList<short> samples)
    {
        const short channelCount = 1;
        const short bitsPerSample = 16;
        const short blockAlign = channelCount * bitsPerSample / 8;
        var dataSize = samples.Count * blockAlign;
        using var stream = new MemoryStream();
        using var writer = new BinaryWriter(stream);
        writer.Write("RIFF"u8.ToArray());
        writer.Write(36 + dataSize);
        writer.Write("WAVE"u8.ToArray());
        writer.Write("fmt "u8.ToArray());
        writer.Write(16);
        writer.Write((short)1);
        writer.Write(channelCount);
        writer.Write(sampleRate);
        writer.Write(sampleRate * blockAlign);
        writer.Write(blockAlign);
        writer.Write(bitsPerSample);
        writer.Write("data"u8.ToArray());
        writer.Write(dataSize);
        foreach (var sample in samples)
        {
            writer.Write(sample);
        }
        writer.Flush();
        return stream.ToArray();
    }
}
