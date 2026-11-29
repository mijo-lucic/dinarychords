using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DinaricChords.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "arrangements");

            migrationBuilder.EnsureSchema(
                name: "catalog");

            migrationBuilder.CreateTable(
                name: "artists",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    slug = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_artists", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "songs",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    artist_id = table.Column<Guid>(type: "uuid", nullable: false),
                    title = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    slug = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    is_published = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_songs", x => x.id);
                    table.ForeignKey(
                        name: "FK_songs_artists_artist_id",
                        column: x => x.artist_id,
                        principalSchema: "catalog",
                        principalTable: "artists",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "arrangements",
                schema: "arrangements",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    song_id = table.Column<Guid>(type: "uuid", nullable: false),
                    display_order = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_arrangements", x => x.id);
                    table.ForeignKey(
                        name: "FK_arrangements_songs_song_id",
                        column: x => x.song_id,
                        principalSchema: "catalog",
                        principalTable: "songs",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "revisions",
                schema: "arrangements",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    arrangement_id = table.Column<Guid>(type: "uuid", nullable: false),
                    original_key = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    chord_pro = table.Column<string>(type: "text", nullable: false),
                    is_published = table.Column<bool>(type: "boolean", nullable: false),
                    is_cleared_for_publication = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_revisions", x => x.id);
                    table.ForeignKey(
                        name: "FK_revisions_arrangements_arrangement_id",
                        column: x => x.arrangement_id,
                        principalSchema: "arrangements",
                        principalTable: "arrangements",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_arrangements_song_id_display_order",
                schema: "arrangements",
                table: "arrangements",
                columns: new[] { "song_id", "display_order" });

            migrationBuilder.CreateIndex(
                name: "IX_artists_slug",
                schema: "catalog",
                table: "artists",
                column: "slug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_revisions_arrangement_id",
                schema: "arrangements",
                table: "revisions",
                column: "arrangement_id");

            migrationBuilder.CreateIndex(
                name: "OnePublishedRevisionPerArrangement",
                schema: "arrangements",
                table: "revisions",
                column: "arrangement_id",
                unique: true,
                filter: "is_published");

            migrationBuilder.CreateIndex(
                name: "IX_songs_artist_id_slug",
                schema: "catalog",
                table: "songs",
                columns: new[] { "artist_id", "slug" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "revisions",
                schema: "arrangements");

            migrationBuilder.DropTable(
                name: "arrangements",
                schema: "arrangements");

            migrationBuilder.DropTable(
                name: "songs",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "artists",
                schema: "catalog");
        }
    }
}
