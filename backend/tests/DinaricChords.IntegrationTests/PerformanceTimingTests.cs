using System.Text.Json;
using DinaricChords.Arrangements.Application;
using Xunit;

namespace DinaricChords.IntegrationTests;

public sealed class PerformanceTimingTests
{
    [Fact]
    public void ValidatesTheSameTimingFixturesAsTheViewer()
    {
        using var cases = JsonDocument.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "timing.json")));
        foreach (var row in cases.RootElement.EnumerateArray())
        {
            Assert.Equal(row[0].GetBoolean(), ChordProSubmission.IsValid(row[1].GetString()!, "Demo", "Demo", "Am"));
        }
    }
}
