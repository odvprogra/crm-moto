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

public sealed record SellerRefDto(Guid Id, string Name);

public sealed record QuotationItemDto(Guid Id, string Description, int Quantity, decimal UnitPrice, decimal Total);

public sealed record QuotationSummaryDto(
    Guid Id,
    string Number,
    Guid CustomerId,
    string CustomerName,
    SellerRefDto Seller,
    Guid? OpportunityId,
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
    SellerRefDto Seller,
    Guid? OpportunityId,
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
    SellerRefDto Seller,
    Guid? OpportunityId,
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
    SellerRefDto Seller,
    Guid? OpportunityId,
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
    IReadOnlyList<OpportunitySummaryDto> Opportunities,
    IReadOnlyList<QuotationSummaryDto> Quotations,
    IReadOnlyList<ReservationDto> Reservations,
    IReadOnlyList<SaleDto> Sales);

public sealed record SalesSummaryDto(
    int SalesThisMonth,
    decimal RevenueThisMonth,
    int DeliveredThisMonth,
    int ActiveReservations,
    int OpenQuotations,
    int OpenOpportunities);

public sealed record OpportunitySummaryDto(
    Guid Id,
    string Number,
    Guid CustomerId,
    string CustomerName,
    SellerRefDto Seller,
    string Source,
    string Interest,
    decimal? Budget,
    string PaymentPreference,
    string Stage,
    DateTime? LastActivityAt,
    DateTime? FirstActivityAt,
    DateTime? NextActionAt,
    string? NextActionNote,
    string? LostReasonCode,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    DateTime? ClosedAt);

public sealed record OpportunityActivityDto(
    Guid Id,
    string Type,
    string Notes,
    DateTime OccurredAt,
    SellerRefDto Author,
    DateTime CreatedAt);

public sealed record OpportunityDto(
    Guid Id,
    string Number,
    Guid CustomerId,
    string CustomerName,
    SellerRefDto Seller,
    string Source,
    string Interest,
    decimal? Budget,
    string PaymentPreference,
    string Stage,
    DateTime? QuotedAt,
    DateTime? FirstActivityAt,
    DateTime? NextActionAt,
    string? NextActionNote,
    Guid? SaleId,
    string? LostReasonCode,
    string? LostReason,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    DateTime? ClosedAt,
    IReadOnlyList<OpportunityActivityDto> Activities,
    IReadOnlyList<QuotationSummaryDto> Quotations);

public sealed record PipelineStageDto(string Stage, int Count, decimal Budget, int StaleCount = 0);

public sealed record SellerDto(
    Guid Id,
    string FullName,
    bool IsActive,
    int OpenOpportunities,
    int WonThisMonth,
    int LostThisMonth,
    int SalesThisMonth,
    decimal RevenueThisMonth,
    double? AvgFirstResponseMinutes = null,
    int MonthlyTargetUnits = 0,
    decimal MonthlyTargetAmount = 0);

public sealed record LostReasonSummaryDto(string ReasonCode, int Count);

public sealed record LeadSourceSummaryDto(string Source, int Total, int Open, int Won, int Lost, decimal Revenue);
