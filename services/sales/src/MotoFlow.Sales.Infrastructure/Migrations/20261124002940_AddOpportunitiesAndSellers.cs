using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MotoFlow.Sales.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddOpportunitiesAndSellers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateSequence(
                name: "opportunity_numbers");

            migrationBuilder.AddColumn<Guid>(
                name: "opportunity_id",
                table: "sales",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "seller_id",
                table: "sales",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<string>(
                name: "seller_name",
                table: "sales",
                type: "character varying(120)",
                maxLength: 120,
                nullable: false,
                defaultValue: "Sin vendedor asignado");

            migrationBuilder.AddColumn<Guid>(
                name: "opportunity_id",
                table: "reservations",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "seller_id",
                table: "reservations",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<string>(
                name: "seller_name",
                table: "reservations",
                type: "character varying(120)",
                maxLength: 120,
                nullable: false,
                defaultValue: "Sin vendedor asignado");

            migrationBuilder.AddColumn<Guid>(
                name: "opportunity_id",
                table: "quotations",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "seller_id",
                table: "quotations",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<string>(
                name: "seller_name",
                table: "quotations",
                type: "character varying(120)",
                maxLength: 120,
                nullable: false,
                defaultValue: "Sin vendedor asignado");

            migrationBuilder.CreateTable(
                name: "opportunities",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    customer_id = table.Column<Guid>(type: "uuid", nullable: false),
                    customer_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    source = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    interest = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    budget = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    payment_preference = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    stage = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    quoted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    sale_id = table.Column<Guid>(type: "uuid", nullable: true),
                    lost_reason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    closed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    seller_id = table.Column<Guid>(type: "uuid", nullable: false),
                    seller_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_opportunities", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "sellers",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    full_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_sellers", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "opportunity_activities",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    opportunity_id = table.Column<Guid>(type: "uuid", nullable: false),
                    type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    notes = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    occurred_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    author_id = table.Column<Guid>(type: "uuid", nullable: false),
                    author_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_opportunity_activities", x => x.id);
                    table.ForeignKey(
                        name: "fk_opportunity_activities_opportunities_opportunity_id",
                        column: x => x.opportunity_id,
                        principalTable: "opportunities",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_quotations_seller_id",
                table: "quotations",
                column: "seller_id");

            migrationBuilder.CreateIndex(
                name: "ix_reservations_seller_id",
                table: "reservations",
                column: "seller_id");

            migrationBuilder.CreateIndex(
                name: "ix_sales_seller_id",
                table: "sales",
                column: "seller_id");

            migrationBuilder.CreateIndex(
                name: "ix_opportunities_seller_id",
                table: "opportunities",
                column: "seller_id");

            migrationBuilder.CreateIndex(
                name: "ix_quotations_opportunity_id",
                table: "quotations",
                column: "opportunity_id");

            migrationBuilder.CreateIndex(
                name: "ix_opportunities_customer_id",
                table: "opportunities",
                column: "customer_id");

            migrationBuilder.CreateIndex(
                name: "ix_opportunities_number",
                table: "opportunities",
                column: "number",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_opportunities_stage",
                table: "opportunities",
                column: "stage");

            migrationBuilder.CreateIndex(
                name: "ix_opportunity_activities_opportunity_id_occurred_at",
                table: "opportunity_activities",
                columns: new[] { "opportunity_id", "occurred_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_quotations_seller_id",
                table: "quotations");

            migrationBuilder.DropIndex(
                name: "ix_reservations_seller_id",
                table: "reservations");

            migrationBuilder.DropIndex(
                name: "ix_sales_seller_id",
                table: "sales");

            migrationBuilder.DropTable(
                name: "opportunity_activities");

            migrationBuilder.DropTable(
                name: "sellers");

            migrationBuilder.DropTable(
                name: "opportunities");

            migrationBuilder.DropIndex(
                name: "ix_quotations_opportunity_id",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "opportunity_id",
                table: "sales");

            migrationBuilder.DropColumn(
                name: "seller_id",
                table: "sales");

            migrationBuilder.DropColumn(
                name: "seller_name",
                table: "sales");

            migrationBuilder.DropColumn(
                name: "opportunity_id",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "seller_id",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "seller_name",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "opportunity_id",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "seller_id",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "seller_name",
                table: "quotations");

            migrationBuilder.DropSequence(
                name: "opportunity_numbers");
        }
    }
}
