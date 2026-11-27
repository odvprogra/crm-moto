using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MotoFlow.Sales.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddOpportunityFollowUpAndLostReasonCode : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "first_activity_at",
                table: "opportunities",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "lost_reason_code",
                table: "opportunities",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "next_action_at",
                table: "opportunities",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "next_action_note",
                table: "opportunities",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "next_action_reminded_at",
                table: "opportunities",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_opportunities_next_action_at",
                table: "opportunities",
                column: "next_action_at");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_opportunities_next_action_at",
                table: "opportunities");

            migrationBuilder.DropColumn(
                name: "first_activity_at",
                table: "opportunities");

            migrationBuilder.DropColumn(
                name: "lost_reason_code",
                table: "opportunities");

            migrationBuilder.DropColumn(
                name: "next_action_at",
                table: "opportunities");

            migrationBuilder.DropColumn(
                name: "next_action_note",
                table: "opportunities");

            migrationBuilder.DropColumn(
                name: "next_action_reminded_at",
                table: "opportunities");
        }
    }
}
