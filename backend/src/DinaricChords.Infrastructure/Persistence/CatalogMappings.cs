using DinaricChords.Catalog.Domain;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

internal static class CatalogMappings
{
    internal static void Configure(ModelBuilder modelBuilder)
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

        modelBuilder.Entity<ArtistAlias>(entity =>
        {
            entity.ToTable("artist_aliases", "catalog");
            entity.HasKey(alias => alias.Id);
            entity.Property(alias => alias.Id).HasColumnName("id");
            entity.Property(alias => alias.ArtistId).HasColumnName("artist_id");
            entity.Property(alias => alias.Name).HasColumnName("name").HasMaxLength(200);
            entity.HasIndex(alias => new { alias.ArtistId, alias.Name }).IsUnique();
            entity.HasOne<Artist>().WithMany().HasForeignKey(alias => alias.ArtistId);
        });
    }
}
