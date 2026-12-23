using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DinaricChords.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SongGenres : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string[]>(
                name: "genres",
                schema: "catalog",
                table: "songs",
                type: "text[]",
                nullable: false,
                defaultValueSql: "ARRAY[]::text[]");

            migrationBuilder.AddColumn<string[]>(
                name: "Genres",
                schema: "catalog",
                table: "song_submissions",
                type: "text[]",
                nullable: false,
                defaultValueSql: "ARRAY[]::text[]");

            migrationBuilder.AddColumn<string[]>(
                name: "Genres",
                schema: "catalog",
                table: "song_drafts",
                type: "text[]",
                nullable: false,
                defaultValueSql: "ARRAY[]::text[]");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "genres",
                schema: "catalog",
                table: "songs");

            migrationBuilder.DropColumn(
                name: "Genres",
                schema: "catalog",
                table: "song_submissions");

            migrationBuilder.DropColumn(
                name: "Genres",
                schema: "catalog",
                table: "song_drafts");
        }
    }
}
