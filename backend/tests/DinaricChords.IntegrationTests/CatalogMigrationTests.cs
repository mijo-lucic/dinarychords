using DinaricChords.Arrangements.Domain;
using DinaricChords.Catalog.Domain;
using DinaricChords.Infrastructure.Persistence;
using DinaricChords.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using Xunit;

namespace DinaricChords.IntegrationTests;

public sealed class CatalogMigrationTests(PostgreSqlFixture postgres) : IClassFixture<PostgreSqlFixture>
{
    private const string InitialMigration = "20261128231916_InitialCatalog";

    [Fact]
    public async Task EmptyDatabaseMigratesAndRepeatedSeedingPreservesTheDemoRows()
    {
        await using var database = await postgres.CreateEmptyDatabaseAsync();
        await database.Database.MigrateAsync();
        Assert.Contains(InitialMigration, await database.Database.GetAppliedMigrationsAsync());
        Assert.Empty(await database.Database.GetPendingMigrationsAsync());
        Assert.False(database.Database.HasPendingModelChanges());

        await DemoCatalogSeed.SeedAsync(database, CancellationToken.None);
        var firstSongIds = await database.Set<Song>().OrderBy(song => song.Id).Select(song => song.Id).ToArrayAsync();
        Assert.Equal(3, firstSongIds.Length);

        await DemoCatalogSeed.SeedAsync(database, CancellationToken.None);
        Assert.Equal(firstSongIds, await database.Set<Song>().OrderBy(song => song.Id).Select(song => song.Id).ToArrayAsync());
        Assert.Equal(2, await database.Set<Artist>().CountAsync());
        Assert.Equal(3, await database.Set<Arrangement>().CountAsync());
        Assert.Equal(3, await database.Set<ArrangementRevision>().CountAsync());

        var arrangementId = await database.Set<Arrangement>().Select(arrangement => arrangement.Id).FirstAsync();
        database.Add(new ArrangementRevision(Guid.NewGuid(), arrangementId, "C", "[C]Druga javna revizija", true, true));
        var failure = await Assert.ThrowsAsync<DbUpdateException>(() => database.SaveChangesAsync());
        var postgresFailure = Assert.IsType<PostgresException>(failure.InnerException);
        Assert.Equal(PostgresErrorCodes.UniqueViolation, postgresFailure.SqlState);
        Assert.Equal("OnePublishedRevisionPerArrangement", postgresFailure.ConstraintName);
    }

    [Fact]
    public async Task UpgradingTheInitialSchemaPreservesExistingCatalogAndRevisionIds()
    {
        await using var database = await postgres.CreateEmptyDatabaseAsync();
        await database.Database.GetService<IMigrator>().MigrateAsync(InitialMigration);

        var artist = new Artist(Guid.NewGuid(), "Proljetni vjetar", "proljetni-vjetar");
        var song = new Song(Guid.NewGuid(), artist.Id, "Svjetlo na vodi", "svjetlo-na-vodi", isPublished: true);
        var arrangement = new Arrangement(Guid.NewGuid(), song.Id);
        var revision = new ArrangementRevision(Guid.NewGuid(), arrangement.Id, "C", "[C]Svjetlo na vodi", true, true);
        // Insert using the initial schema so future model changes can be verified against this baseline.
        await database.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO catalog.artists (id, name, slug)
            VALUES ({artist.Id}, {artist.Name}, {artist.Slug});
            INSERT INTO catalog.songs (id, artist_id, title, slug, is_published)
            VALUES ({song.Id}, {song.ArtistId}, {song.Title}, {song.Slug}, {song.IsPublished});
            INSERT INTO arrangements.arrangements (id, song_id, display_order)
            VALUES ({arrangement.Id}, {arrangement.SongId}, {arrangement.DisplayOrder});
            INSERT INTO arrangements.revisions (id, arrangement_id, original_key, chord_pro, is_published, is_cleared_for_publication)
            VALUES ({revision.Id}, {revision.ArrangementId}, {revision.OriginalKey}, {revision.ChordPro},
                    {revision.IsPublished}, {revision.IsClearedForPublication});
            """);

        await database.Database.GetService<IMigrator>().MigrateAsync("20261210142615_SongSubmissions");
        var existingSubmission = new SongSubmission(Guid.NewGuid(), null, "Vrtni sastav", "Vrtne staze", "C",
            "[C]Vrtne staze", DateTimeOffset.UtcNow);
        await database.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO catalog.song_submissions ("Id", "Artist", "Title", "OriginalKey", "ChordPro", "SubmittedAt", "Status")
            VALUES ({existingSubmission.Id}, {existingSubmission.Artist}, {existingSubmission.Title}, {existingSubmission.OriginalKey},
                    {existingSubmission.ChordPro}, {existingSubmission.SubmittedAt}, {nameof(SubmissionStatus.Pending)});
            """);
        await database.Database.MigrateAsync();

        var restoredSubmission = await database.Set<SongSubmission>().SingleAsync(row => row.Id == existingSubmission.Id);
        Assert.Equal(SubmissionStatus.Pending, restoredSubmission.Status);
        Assert.Equal(existingSubmission.ChordPro, restoredSubmission.ChordPro);
        Assert.Empty(restoredSubmission.Genres);
        Assert.Empty(await database.Set<SongDraft>().ToListAsync());
        var restoredSong = await database.Set<Song>().SingleAsync(existing => existing.Id == song.Id);
        var restoredRevision = await database.Set<ArrangementRevision>().SingleAsync(existing => existing.Id == revision.Id);
        Assert.Equal(artist.Id, restoredSong.ArtistId);
        Assert.Equal(song.Slug, restoredSong.Slug);
        Assert.True(restoredSong.IsPublished);
        Assert.Empty(restoredSong.Genres);
        Assert.Equal(arrangement.Id, restoredRevision.ArrangementId);
        Assert.Equal(revision.ChordPro, restoredRevision.ChordPro);
        Assert.True(restoredRevision.IsPublished);
        Assert.True(restoredRevision.IsClearedForPublication);
        Assert.Empty(await database.Database.GetPendingMigrationsAsync());

        var alias = new ArtistAlias(Guid.NewGuid(), artist.Id, "Proljetni povjetarac");
        database.Add(alias);
        await database.SaveChangesAsync();
        Assert.Equal(alias.Name, await database.Set<ArtistAlias>()
            .Where(existing => existing.ArtistId == artist.Id).Select(existing => existing.Name).SingleAsync());
    }

    [Fact]
    public async Task UpgradingIdentityGrantsMusicianToExistingAccounts()
    {
        await using var database = await postgres.CreateEmptyDatabaseAsync();
        await database.Database.GetService<IMigrator>().MigrateAsync("20261129205748_AccountIdentity");
        var existing = new AccountUser { UserName = "existing@example.invalid", Email = "existing@example.invalid", EmailConfirmed = true };
        database.Users.Add(existing);
        await database.SaveChangesAsync();

        await database.Database.MigrateAsync();

        var role = await database.Roles.SingleAsync(row => row.Name == AccountPolicies.Musician);
        Assert.True(await database.Set<IdentityUserRole<Guid>>().AnyAsync(row => row.RoleId == role.Id && row.UserId == existing.Id));
    }
}
