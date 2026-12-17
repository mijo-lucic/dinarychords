using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DinaricChords.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SongDrafts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "song_drafts",
                schema: "catalog",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ContributorId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubmissionId = table.Column<Guid>(type: "uuid", nullable: true),
                    Artist = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Title = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    OriginalKey = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ChordPro = table.Column<string>(type: "text", nullable: false),
                    Version = table.Column<int>(type: "integer", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_song_drafts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_song_drafts_AspNetUsers_ContributorId",
                        column: x => x.ContributorId,
                        principalSchema: "identity",
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_song_drafts_song_submissions_SubmissionId",
                        column: x => x.SubmissionId,
                        principalSchema: "catalog",
                        principalTable: "song_submissions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_song_drafts_ContributorId_UpdatedAt_Id",
                schema: "catalog",
                table: "song_drafts",
                columns: new[] { "ContributorId", "UpdatedAt", "Id" },
                filter: "\"SubmissionId\" IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_song_drafts_SubmissionId",
                schema: "catalog",
                table: "song_drafts",
                column: "SubmissionId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "song_drafts",
                schema: "catalog");
        }
    }
}
