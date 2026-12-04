using DinaricChords.Arrangements.Domain;
using DinaricChords.Catalog.Domain;
using Xunit;

namespace DinaricChords.IntegrationTests;

public sealed class ModuleBoundaryTests
{
    [Theory]
    [InlineData(typeof(Artist))]
    [InlineData(typeof(Arrangement))]
    public void BusinessModulesHaveNoDependenciesOnTransportStorageOrEachOther(Type moduleType)
    {
        var references = moduleType.Assembly.GetReferencedAssemblies().Select(reference => reference.Name ?? "");
        Assert.DoesNotContain(references, name =>
            name.StartsWith("Microsoft.AspNetCore", StringComparison.Ordinal) ||
            name.StartsWith("Microsoft.EntityFrameworkCore", StringComparison.Ordinal) ||
            name.StartsWith("Npgsql", StringComparison.Ordinal) ||
            name.StartsWith("DinaricChords.", StringComparison.Ordinal));
    }
}
