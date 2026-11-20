namespace MotoFlow.BuildingBlocks.Domain;

public static class Guard
{
    public static string Required(string? value, string code, string message)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new DomainException(code, message);
        }
        return value.Trim();
    }

    public static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    public static decimal NotNegative(decimal value, string code, string message)
    {
        if (value < 0)
        {
            throw new DomainException(code, message);
        }
        return decimal.Round(value, 2);
    }

    public static int Positive(int value, string code, string message)
    {
        if (value <= 0)
        {
            throw new DomainException(code, message);
        }
        return value;
    }
}
