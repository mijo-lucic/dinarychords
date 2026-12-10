using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DinaricChords.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SongSubmissions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                INSERT INTO identity."AspNetRoles" ("Id", "Name", "NormalizedName", "ConcurrencyStamp")
                VALUES ('637a18d2-12a2-4fc8-a11a-d982a28417eb', 'Musician', 'MUSICIAN', '637a18d2-12a2-4fc8-a11a-d982a28417eb')
                ON CONFLICT ("NormalizedName") DO NOTHING;

                INSERT INTO identity."AspNetUserRoles" ("UserId", "RoleId")
                SELECT users."Id", roles."Id" FROM identity."AspNetUsers" users
                CROSS JOIN identity."AspNetRoles" roles WHERE roles."NormalizedName" = 'MUSICIAN'
                ON CONFLICT DO NOTHING;
                """);

            migrationBuilder.CreateTable(
                name: "song_submissions",
                schema: "catalog",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ContributorId = table.Column<Guid>(type: "uuid", nullable: true),
                    Artist = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Title = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    OriginalKey = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ChordPro = table.Column<string>(type: "text", nullable: false),
                    SubmittedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    ReviewerId = table.Column<Guid>(type: "uuid", nullable: true),
                    ReviewedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    SongId = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_song_submissions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_song_submissions_AspNetUsers_ContributorId",
                        column: x => x.ContributorId,
                        principalSchema: "identity",
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_song_submissions_AspNetUsers_ReviewerId",
                        column: x => x.ReviewerId,
                        principalSchema: "identity",
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_song_submissions_songs_SongId",
                        column: x => x.SongId,
                        principalSchema: "catalog",
                        principalTable: "songs",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_song_submissions_ContributorId",
                schema: "catalog",
                table: "song_submissions",
                column: "ContributorId");

            migrationBuilder.CreateIndex(
                name: "IX_song_submissions_ReviewerId",
                schema: "catalog",
                table: "song_submissions",
                column: "ReviewerId");

            migrationBuilder.CreateIndex(
                name: "IX_song_submissions_SongId",
                schema: "catalog",
                table: "song_submissions",
                column: "SongId");

            migrationBuilder.CreateIndex(
                name: "IX_song_submissions_Status_SubmittedAt_Id",
                schema: "catalog",
                table: "song_submissions",
                columns: new[] { "Status", "SubmittedAt", "Id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Keep account roles granted before and after the migration when rolling back the catalog feature.
            migrationBuilder.DropTable(
                name: "song_submissions",
                schema: "catalog");
        }
    }
}
