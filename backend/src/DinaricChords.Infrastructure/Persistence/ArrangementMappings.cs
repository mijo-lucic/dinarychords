using DinaricChords.Arrangements.Domain;
using DinaricChords.Catalog.Domain;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

internal static class ArrangementMappings
{
    internal static void Configure(ModelBuilder modelBuilder)
    {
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
