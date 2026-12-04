using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DinaricChords.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ArtistAliases : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "artist_aliases",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    artist_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_artist_aliases", x => x.id);
                    table.ForeignKey(
                        name: "FK_artist_aliases_artists_artist_id",
                        column: x => x.artist_id,
                        principalSchema: "catalog",
                        principalTable: "artists",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_artist_aliases_artist_id_name",
                schema: "catalog",
                table: "artist_aliases",
                columns: new[] { "artist_id", "name" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "artist_aliases",
                schema: "catalog");
        }
    }
}
