namespace MotoFlow.Sales.Application;

public sealed record CustomerDto(
    Guid Id,
    string Type,
    string FullName,
    string? DocumentId,
    string Phone,
    string? Email,
    string? Interest,
    DateTime CreatedAt,
    DateTime UpdatedAt);

public sealed record UnitSnapshotDto(Guid UnitId, string Identifier, string Description, string Color, decimal Price);

public sealed record QuotationItemDto(Guid Id, string Description, int Quantity, decimal UnitPrice, decimal Total);

public sealed record QuotationSummaryDto(
    Guid Id,
    string Number,
    Guid CustomerId,
    string CustomerName,
    string MotorcycleDescription,
    decimal Total,
    string Status,
    DateTime ValidUntil,
    DateTime CreatedAt);

public sealed record QuotationDto(
    Guid Id,
    string Number,
    Guid CustomerId,
    string CustomerName,
    UnitSnapshotDto Unit,
    IReadOnlyList<QuotationItemDto> Items,
    string DiscountType,
    decimal DiscountValue,
    decimal Subtotal,
    decimal DiscountAmount,
    decimal Total,
    string Status,
    DateTime ValidUntil,
    DateTime CreatedAt,
    DateTime? SentAt,
    DateTime? AcceptedAt,
    DateTime? ClosedAt,
    Guid? ReservationId);

public sealed record ReservationDto(
    Guid Id,
    Guid QuotationId,
    Guid CustomerId,
    string CustomerName,
    UnitSnapshotDto Unit,
    string Status,
    DateTime RequestedAt,
    DateTime? ActivatedAt,
    DateTime? ExpiresAt,
    DateTime? ClosedAt,
    string? Reason,
    DateTime? UnitReleasedAt);

public sealed record SaleDto(
    Guid Id,
    string Number,
    Guid ReservationId,
    Guid QuotationId,
    Guid CustomerId,
    string CustomerName,
    UnitSnapshotDto Unit,
    decimal Total,
    string PaymentMethod,
    string PaymentReference,
    string Status,
    DateTime ConfirmedAt,
    DateTime? ReadyForDeliveryAt,
    DateTime? DeliveredAt,
    string? DeliveryNotes,
    DateTime? OwnerAssignedAt,
    DateTime? CancelledAt,
    string? CancelReason,
    DateTime? UnitReleasedAt);

public sealed record CustomerHistoryDto(
    CustomerDto Customer,
    IReadOnlyList<QuotationSummaryDto> Quotations,
    IReadOnlyList<ReservationDto> Reservations,
    IReadOnlyList<SaleDto> Sales);

public sealed record SalesSummaryDto(
    int SalesThisMonth,
    decimal RevenueThisMonth,
    int DeliveredThisMonth,
    int ActiveReservations,
    int OpenQuotations);
