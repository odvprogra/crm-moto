using System.Text.RegularExpressions;
using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Motorcycles.Domain;

public sealed partial record Vin
{
    private Vin(string value) => Value = value;

    public string Value { get; }

    public static Vin Create(string? value)
    {
        var normalized = value?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!Pattern().IsMatch(normalized))
        {
            throw new DomainException(
                "motorcycle.invalid_vin",
                "El VIN debe tener 17 caracteres (letras y números, sin I, O ni Q).");
        }
        return new Vin(normalized);
    }

    public override string ToString() => Value;

    [GeneratedRegex("^[A-HJ-NPR-Z0-9]{17}$")]
    private static partial Regex Pattern();
}

public sealed partial record SerialNumber
{
    private SerialNumber(string value) => Value = value;

    public string Value { get; }

    public static SerialNumber Create(string? value)
    {
        var normalized = value?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!Pattern().IsMatch(normalized))
        {
            throw new DomainException(
                "motorcycle.invalid_serial_number",
                "El número de serie debe tener entre 5 y 30 caracteres (letras, números o guiones).");
        }
        return new SerialNumber(normalized);
    }

    public override string ToString() => Value;

    [GeneratedRegex("^[A-Z0-9-]{5,30}$")]
    private static partial Regex Pattern();
}
