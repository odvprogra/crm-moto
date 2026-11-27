using System.Globalization;
using MotoFlow.Motorcycles.Application;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace MotoFlow.Motorcycles.Infrastructure;

public sealed class QuestPdfDatasheetRenderer : IDatasheetRenderer
{
    private const string Accent = "#1E3A8A";
    private const string Ink = "#111827";
    private const string Muted = "#6B7280";
    private const string Line = "#E5E7EB";
    private const string Surface = "#F8F9FA";
    private const string NotProvided = "—";

    private static readonly CultureInfo Bolivia = CultureInfo.GetCultureInfo("es-BO");
    private static readonly TimeSpan BoliviaOffset = TimeSpan.FromHours(-4);

    private static readonly IReadOnlyDictionary<string, string> StatusLabels = new Dictionary<string, string>
    {
        ["available"] = "Disponible",
        ["reserved"] = "Reservada",
        ["sold"] = "Vendida",
        ["delivered"] = "Entregada",
    };

    static QuestPdfDatasheetRenderer() => QuestPDF.Settings.License = LicenseType.Community;

    public byte[] Render(DatasheetDto datasheet) =>
        Document.Create(document => document.Page(page =>
        {
            page.Size(PageSizes.A4);
            page.Margin(36);
            page.DefaultTextStyle(style => style.FontSize(10).FontColor(Ink));
            page.Header().Element(header => Header(header, datasheet));
            page.Content().PaddingVertical(18).Element(content => Content(content, datasheet));
            page.Footer().Element(footer => Footer(footer, datasheet));
        }))
        .WithMetadata(new DocumentMetadata
        {
            Title = $"Ficha técnica · {datasheet.Title}",
            Author = "MotoFlow",
            Subject = "Ficha técnica de la motocicleta",
        })
        .GeneratePdf();

    private static void Header(IContainer container, DatasheetDto datasheet) =>
        container.Background(Accent).Padding(18).Row(row =>
        {
            row.RelativeItem().Column(column =>
            {
                column.Item().Text("MOTOFLOW · FICHA TÉCNICA").FontSize(9).LetterSpacing(0.08f).FontColor(Colors.White).SemiBold();
                column.Item().PaddingTop(6).Text(datasheet.Title).FontSize(20).Bold().FontColor(Colors.White);
                column.Item().Text(Subtitle(datasheet)).FontSize(10).FontColor(Colors.White);
            });
            row.ConstantItem(150).AlignRight().AlignMiddle().Column(column =>
            {
                column.Item().AlignRight().Text(datasheet.UnitId is null ? "Precio base" : "Precio").FontSize(9).FontColor(Colors.White);
                column.Item().AlignRight().Text(Money(datasheet.Price)).FontSize(16).Bold().FontColor(Colors.White);
            });
        });

    private static void Content(IContainer container, DatasheetDto datasheet) =>
        container.Column(column =>
        {
            column.Spacing(16);

            if (datasheet.UnitId is not null)
            {
                column.Item().Element(item => Section(item, "Unidad", [
                    ("VIN", datasheet.Vin ?? NotProvided),
                    ("Color", datasheet.Color ?? NotProvided),
                    ("Año", datasheet.Year?.ToString(Bolivia) ?? NotProvided),
                    ("Estado", datasheet.Status is { } status ? StatusLabels.GetValueOrDefault(status, status) : NotProvided),
                ]));
            }

            var specs = datasheet.Specs;
            column.Item().Element(item => Section(item, "Motor y transmisión", [
                ("Motor", specs.EngineType ?? NotProvided),
                ("Cilindrada", $"{datasheet.EngineCc} cc"),
                ("Potencia", Measure(specs.PowerHp, "HP")),
                ("Torque", Measure(specs.TorqueNm, "Nm")),
                ("Transmisión", specs.Transmission ?? NotProvided),
                ("Alimentación", specs.FuelSystem ?? NotProvided),
                ("Refrigeración", specs.Cooling ?? NotProvided),
                ("Arranque", specs.StartSystem ?? NotProvided),
            ]));
            column.Item().Element(item => Section(item, "Chasis", [
                ("Freno delantero", specs.FrontBrake ?? NotProvided),
                ("Freno trasero", specs.RearBrake ?? NotProvided),
                ("Neumáticos", specs.Tires ?? NotProvided),
            ]));
            column.Item().Element(item => Section(item, "Dimensiones y capacidades", [
                ("Tanque de combustible", Measure(specs.FuelCapacityLiters, "L")),
                ("Peso", Measure(specs.WeightKg, "kg")),
                ("Altura del asiento", Measure(specs.SeatHeightMm, "mm")),
                ("Velocidad máxima", Measure(specs.TopSpeedKmh, "km/h")),
            ]));

            if (specs.Highlights is { } highlights)
            {
                column.Item().Element(item => Highlights(item, highlights));
            }

            if (specs.HasNoData())
            {
                column.Item().Background(Surface).Padding(10)
                    .Text("Esta versión todavía no tiene la ficha técnica completa. Consulta los detalles con tu asesor.")
                    .FontColor(Muted).Italic();
            }
        });

    private static void Section(IContainer container, string title, IReadOnlyList<(string Label, string Value)> rows) =>
        container.Column(column =>
        {
            column.Item().PaddingBottom(4).BorderBottom(1.5f).BorderColor(Accent)
                .Text(title.ToUpper(Bolivia)).FontSize(9).SemiBold().LetterSpacing(0.06f).FontColor(Accent);
            column.Item().Table(table =>
            {
                table.ColumnsDefinition(columns =>
                {
                    columns.RelativeColumn(2);
                    columns.RelativeColumn(3);
                });

                foreach (var (label, value) in rows)
                {
                    table.Cell().BorderBottom(0.5f).BorderColor(Line).PaddingVertical(5).Text(label).FontColor(Muted);
                    table.Cell().BorderBottom(0.5f).BorderColor(Line).PaddingVertical(5).Text(value).SemiBold();
                }
            });
        });

    private static void Highlights(IContainer container, string highlights) =>
        container.Column(column =>
        {
            column.Item().PaddingBottom(4).BorderBottom(1.5f).BorderColor(Accent)
                .Text("EQUIPAMIENTO DESTACADO").FontSize(9).SemiBold().LetterSpacing(0.06f).FontColor(Accent);
            foreach (var line in highlights.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                column.Item().PaddingTop(5).Row(row =>
                {
                    row.ConstantItem(12).Text("•").FontColor(Accent).Bold();
                    row.RelativeItem().Text(line.TrimStart('-', '•', ' '));
                });
            }
        });

    private static void Footer(IContainer container, DatasheetDto datasheet) =>
        container.BorderTop(0.5f).BorderColor(Line).PaddingTop(8).Row(row =>
        {
            row.RelativeItem().Text(text =>
            {
                text.DefaultTextStyle(style => style.FontSize(8).FontColor(Muted));
                text.Span($"Generada el {LocalTime(datasheet.GeneratedAt)} (hora de Bolivia). ");
                text.Span("Precios en bolivianos, referenciales y sujetos a cambio sin previo aviso.");
            });
            row.ConstantItem(70).AlignRight().Text(text =>
            {
                text.DefaultTextStyle(style => style.FontSize(8).FontColor(Muted));
                text.Span("Página ");
                text.CurrentPageNumber();
                text.Span(" de ");
                text.TotalPages();
            });
        });

    private static string Subtitle(DatasheetDto datasheet) =>
        string.Join(" · ", new[] { datasheet.Category, $"{datasheet.EngineCc} cc" }.Where(part => !string.IsNullOrWhiteSpace(part)));

    private static string Money(decimal amount) => $"Bs {amount.ToString("N2", Bolivia)}";

    private static string Measure(decimal? value, string unit) => value is { } number ? $"{number.ToString("0.#", Bolivia)} {unit}" : NotProvided;

    private static string Measure(int? value, string unit) => value is { } number ? $"{number.ToString("N0", Bolivia)} {unit}" : NotProvided;

    private static string LocalTime(DateTime utc) =>
        new DateTimeOffset(DateTime.SpecifyKind(utc, DateTimeKind.Utc)).ToOffset(BoliviaOffset).ToString("dd/MM/yyyy HH:mm", Bolivia);
}
