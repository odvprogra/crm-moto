namespace MotoFlow.BuildingBlocks.Application;

public sealed record PageRequest
{
    public const int DefaultSize = 20;
    public const int MaxSize = 100;

    public PageRequest(int? page, int? size)
    {
        Page = Math.Max(0, page ?? 0);
        Size = Math.Clamp(size ?? DefaultSize, 1, MaxSize);
    }

    public int Page { get; }
    public int Size { get; }
    public int Offset => Page * Size;
}

public sealed record PagedList<T>(IReadOnlyList<T> Items, int Page, int Size, int TotalItems, int TotalPages)
{
    public static PagedList<T> Create(IReadOnlyList<T> items, PageRequest request, int totalItems) =>
        new(items, request.Page, request.Size, totalItems, (int)Math.Ceiling(totalItems / (double)request.Size));
}
