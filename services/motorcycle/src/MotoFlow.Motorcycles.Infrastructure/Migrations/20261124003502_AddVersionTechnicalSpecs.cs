using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MotoFlow.Motorcycles.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddVersionTechnicalSpecs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "spec_cooling",
                table: "versions",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "spec_engine_type",
                table: "versions",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "spec_front_brake",
                table: "versions",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "spec_fuel_capacity_liters",
                table: "versions",
                type: "numeric(5,1)",
                precision: 5,
                scale: 1,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "spec_fuel_system",
                table: "versions",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "spec_highlights",
                table: "versions",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "spec_power_hp",
                table: "versions",
                type: "numeric(6,1)",
                precision: 6,
                scale: 1,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "spec_rear_brake",
                table: "versions",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "spec_seat_height_mm",
                table: "versions",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "spec_start_system",
                table: "versions",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "spec_tires",
                table: "versions",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "spec_top_speed_kmh",
                table: "versions",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "spec_torque_nm",
                table: "versions",
                type: "numeric(6,1)",
                precision: 6,
                scale: 1,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "spec_transmission",
                table: "versions",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "spec_weight_kg",
                table: "versions",
                type: "numeric(6,1)",
                precision: 6,
                scale: 1,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "spec_cooling",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_engine_type",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_front_brake",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_fuel_capacity_liters",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_fuel_system",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_highlights",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_power_hp",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_rear_brake",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_seat_height_mm",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_start_system",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_tires",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_top_speed_kmh",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_torque_nm",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_transmission",
                table: "versions");

            migrationBuilder.DropColumn(
                name: "spec_weight_kg",
                table: "versions");
        }
    }
}
