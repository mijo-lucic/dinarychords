using DinaricChords.Arrangements.Domain;
using DinaricChords.Catalog.Domain;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

public sealed class DinaricChordsDbContext(DbContextOptions<DinaricChordsDbContext> options) : DbContext(options)
{
    internal DbSet<Artist> Artists => Set<Artist>();
    internal DbSet<Song> Songs => Set<Song>();
    internal DbSet<Arrangement> Arrangements => Set<Arrangement>();
    internal DbSet<ArrangementRevision> ArrangementRevisions => Set<ArrangementRevision>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Artist>(entity =>
        {
            entity.ToTable("artists", "catalog");
            entity.HasKey(artist => artist.Id);
            entity.Property(artist => artist.Id).HasColumnName("id");
            entity.Property(artist => artist.Name).HasColumnName("name").HasMaxLength(200);
            entity.Property(artist => artist.Slug).HasColumnName("slug").HasMaxLength(200);
            entity.HasIndex(artist => artist.Slug).IsUnique();
        });

        modelBuilder.Entity<Song>(entity =>
        {
            entity.ToTable("songs", "catalog");
            entity.HasKey(song => song.Id);
            entity.Property(song => song.Id).HasColumnName("id");
            entity.Property(song => song.ArtistId).HasColumnName("artist_id");
            entity.Property(song => song.Title).HasColumnName("title").HasMaxLength(250);
            entity.Property(song => song.Slug).HasColumnName("slug").HasMaxLength(250);
            entity.Property(song => song.IsPublished).HasColumnName("is_published");
            entity.HasIndex(song => new { song.ArtistId, song.Slug }).IsUnique();
            entity.HasOne<Artist>().WithMany().HasForeignKey(song => song.ArtistId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Arrangement>(entity =>
        {
            entity.ToTable("arrangements", "arrangements");
            entity.HasKey(arrangement => arrangement.Id);
            entity.Property(arrangement => arrangement.Id).HasColumnName("id");
            entity.Property(arrangement => arrangement.SongId).HasColumnName("song_id");
            entity.Property(arrangement => arrangement.DisplayOrder).HasColumnName("display_order");
            entity.HasIndex(arrangement => new { arrangement.SongId, arrangement.DisplayOrder });
            entity.HasOne<Song>().WithMany().HasForeignKey(arrangement => arrangement.SongId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ArrangementRevision>(entity =>
        {
            entity.ToTable("revisions", "arrangements");
            entity.HasKey(revision => revision.Id);
            entity.Property(revision => revision.Id).HasColumnName("id");
            entity.Property(revision => revision.ArrangementId).HasColumnName("arrangement_id");
            entity.Property(revision => revision.OriginalKey).HasColumnName("original_key").HasMaxLength(32);
            entity.Property(revision => revision.ChordPro).HasColumnName("chord_pro");
            entity.Property(revision => revision.IsPublished).HasColumnName("is_published");
            entity.Property(revision => revision.IsClearedForPublication).HasColumnName("is_cleared_for_publication");
            entity.HasIndex(revision => revision.ArrangementId);
            entity.HasIndex(revision => revision.ArrangementId, "OnePublishedRevisionPerArrangement")
                .IsUnique().HasFilter("is_published");
            entity.HasOne<Arrangement>().WithMany().HasForeignKey(revision => revision.ArrangementId);
        });
    }
}
