using DinaricChords.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

internal static class IdentityMappings
{
    internal static void Configure(ModelBuilder modelBuilder)
    {
        modelBuilder.UseOpenIddict<Guid>();
        // Identity UI supplies these limits through store options. Keep direct migration contexts consistent.
        modelBuilder.Entity<IdentityUserLogin<Guid>>(login =>
        {
            login.Property(value => value.LoginProvider).HasMaxLength(128);
            login.Property(value => value.ProviderKey).HasMaxLength(128);
        });
        modelBuilder.Entity<IdentityUserToken<Guid>>(token =>
        {
            token.Property(value => value.LoginProvider).HasMaxLength(128);
            token.Property(value => value.Name).HasMaxLength(128);
        });
        modelBuilder.Entity<AccountUser>(user =>
        {
            user.Property(account => account.DisplayName).HasMaxLength(80);
            user.Property(account => account.Theme).HasMaxLength(16);
            user.Property(account => account.ChordNotation).HasMaxLength(16);
            user.HasIndex(account => account.NormalizedEmail).IsUnique();
        });

        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        {
            if (entity.GetTableName() is { } table && (table.StartsWith("AspNet", StringComparison.Ordinal)
                || table.StartsWith("OpenIddict", StringComparison.Ordinal)))
            {
                entity.SetSchema("identity");
            }
        }
    }
}
