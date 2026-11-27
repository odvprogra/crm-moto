using System.Text;
using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Motorcycles.Application;
using MotoFlow.Motorcycles.Domain;
using MotoFlow.Motorcycles.Infrastructure;

namespace MotoFlow.Motorcycles.Tests;

public sealed class DatasheetTests
{
    private static readonly DateTime Now = new(2026, 11, 23, 15, 0, 0, DateTimeKind.Utc);

    private static readonly TechnicalSpecsDto Specs = new(
        "Bicilíndrico en paralelo", 45m, 37m, "6 velocidades", "Inyección electrónica", "Líquida", "Eléctrico",
        "Disco de 310 mm con ABS", "Disco de 220 mm con ABS", "110/70-17 · 150/60-17", 14m, 168m, 785, 190,
        "Frenos ABS\nEmbrague asistido");

    private static MotorcycleModel NewModel(out MotorcycleVersion version)
    {
        var model = MotorcycleModel.Create(Guid.NewGuid(), "Ninja 400", "Deportiva", Now);
        version = model.AddVersion("ABS", 399, 52900m);
        return model;
    }

    [Fact]
    public void A_new_version_starts_without_a_datasheet_and_can_receive_one()
    {
        var model = NewModel(out var version);
        Assert.True(version.Specs.IsEmpty);

        model.UpdateVersionSpecs(version.Id, Specs.ToDomain());

        Assert.Equal(45m, version.Specs.PowerHp);
        Assert.Equal("6 velocidades", version.Specs.Transmission);
        Assert.Contains(model.DomainEvents, e => e is VersionSpecsUpdatedDomainEvent);
    }

    [Fact]
    public void Saving_the_same_datasheet_twice_does_not_raise_a_new_event()
    {
        var model = NewModel(out var version);
        model.UpdateVersionSpecs(version.Id, Specs.ToDomain());
        model.ClearDomainEvents();

        model.UpdateVersionSpecs(version.Id, Specs.ToDomain());

        Assert.Empty(model.DomainEvents);
    }

    [Fact]
    public void Datasheet_measures_must_be_positive()
    {
        var exception = Assert.Throws<DomainException>(() => (Specs with { WeightKg = 0 }).ToDomain());

        Assert.Equal("version.invalid_specs", exception.Code);
    }

    [Fact]
    public void The_datasheet_belongs_to_a_version_of_the_same_model()
    {
        var model = NewModel(out _);

        var exception = Assert.Throws<DomainException>(() => model.UpdateVersionSpecs(Guid.NewGuid(), Specs.ToDomain()));

        Assert.Equal("version.not_found", exception.Code);
    }

    [Fact]
    public void The_renderer_produces_a_pdf_for_a_unit_and_for_a_version_without_specs()
    {
        var renderer = new QuestPdfDatasheetRenderer();
        var unit = new DatasheetDto(
            Guid.NewGuid(), "Kawasaki", "Ninja 400", "Deportiva", "ABS", 399, 52900m, Guid.NewGuid(), "JKAEXK40ABN000101", "Verde",
            2026, "available", Specs, Now);
        var bare = unit with { UnitId = null, Vin = null, Color = null, Year = null, Status = null, Specs = new TechnicalSpecsDto(
            null, null, null, null, null, null, null, null, null, null, null, null, null, null, null) };

        foreach (var datasheet in new[] { unit, bare })
        {
            var pdf = renderer.Render(datasheet);
            Assert.True(pdf.Length > 1000);
            Assert.Equal("%PDF", Encoding.ASCII.GetString(pdf, 0, 4));
        }
    }
}
