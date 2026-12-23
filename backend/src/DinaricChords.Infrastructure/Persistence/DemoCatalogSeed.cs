using System.Text.Json;
using DinaricChords.Arrangements.Domain;
using DinaricChords.Catalog.Domain;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

public static class DemoCatalogSeed
{
    public static async Task SeedAsync(DinaricChordsDbContext db, CancellationToken cancellationToken)
    {
        await using var source = typeof(DemoCatalogSeed).Assembly.GetManifestResourceStream("DinaricChords.DemoSongs.json")
            ?? throw new InvalidOperationException("Demo catalog resource is missing.");
        var songs = await JsonSerializer.DeserializeAsync<DemoSong[]>(source, JsonSerializerOptions.Web, cancellationToken)
            ?? throw new InvalidOperationException("Demo catalog resource is empty.");

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        // Serialize concurrent demo seeds within this database.
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(142036, 1)", cancellationToken);
        var artistSlugs = songs.Select(song => song.ArtistSlug).Distinct().ToArray();
        var artists = await db.Artists.Where(artist => artistSlugs.Contains(artist.Slug))
            .ToDictionaryAsync(artist => artist.Slug, cancellationToken);

        foreach (var demo in songs)
        {
            if (!artists.TryGetValue(demo.ArtistSlug, out var artist))
            {
                artist = new Artist(Guid.CreateVersion7(), demo.Artist, demo.ArtistSlug);
                artists.Add(artist.Slug, artist);
                db.Artists.Add(artist);
            }

            if (await db.Songs.AnyAsync(song => song.ArtistId == artist.Id && song.Slug == demo.SongSlug, cancellationToken))
            {
                continue;
            }

            var songId = Guid.CreateVersion7();
            var arrangementId = Guid.CreateVersion7();
            db.Songs.Add(new Song(songId, artist.Id, demo.Title, demo.SongSlug, isPublished: true)
            {
                Genres = demo.Genres ?? []
            });
            db.Arrangements.Add(new Arrangement(arrangementId, songId));
            db.ArrangementRevisions.Add(new ArrangementRevision(Guid.CreateVersion7(), arrangementId,
                demo.OriginalKey, demo.ChordPro, isPublished: true, isClearedForPublication: true));
        }

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    private sealed record DemoSong(string ArtistSlug, string SongSlug, string Title, string Artist, string OriginalKey,
        string ChordPro, string[]? Genres);
}
