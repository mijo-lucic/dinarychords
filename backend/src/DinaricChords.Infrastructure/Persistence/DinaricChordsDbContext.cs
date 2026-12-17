using DinaricChords.Arrangements.Domain;
using DinaricChords.Catalog.Domain;
using DinaricChords.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

public sealed class DinaricChordsDbContext(DbContextOptions<DinaricChordsDbContext> options)
    : IdentityDbContext<AccountUser, IdentityRole<Guid>, Guid>(options)
{
    internal DbSet<Artist> Artists => Set<Artist>();
    internal DbSet<Song> Songs => Set<Song>();
    internal DbSet<SongSubmission> SongSubmissions => Set<SongSubmission>();
    internal DbSet<SongDraft> SongDrafts => Set<SongDraft>();
    internal DbSet<Arrangement> Arrangements => Set<Arrangement>();
    internal DbSet<ArrangementRevision> ArrangementRevisions => Set<ArrangementRevision>();
    protected override Version SchemaVersion => IdentitySchemaVersions.Version1;

    internal static string NormalizeSearchText(string value) => throw new NotSupportedException();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        CatalogMappings.Configure(modelBuilder);
        ArrangementMappings.Configure(modelBuilder);
        IdentityMappings.Configure(modelBuilder);
        modelBuilder.HasDbFunction(() => NormalizeSearchText(default!)).HasSchema("search").HasName("normalize");
    }
}
