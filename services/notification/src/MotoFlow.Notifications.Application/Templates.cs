using System.Globalization;
using MotoFlow.Contracts.Inventory;
using MotoFlow.Contracts.Sales;
using MotoFlow.Contracts.Workshop;
using MotoFlow.Notifications.Domain;

namespace MotoFlow.Notifications.Application;

public static class NotificationTemplates
{
    private static readonly CultureInfo Bolivia = CultureInfo.GetCultureInfo("es-BO");
    private static readonly TimeSpan BoliviaOffset = TimeSpan.FromHours(-4);

    private static readonly IReadOnlyDictionary<string, string> StatusLabels = new Dictionary<string, string>
    {
        ["diagnosis"] = "DIAGNÓSTICO",
        ["in_progress"] = "EN PROCESO",
        ["waiting_for_parts"] = "EN ESPERA DE REPUESTO",
        ["quality_control"] = "CONTROL DE CALIDAD",
    };

    public static NotificationContent For(QuotationSent e) => new(
        $"Tu cotización {e.Number} de MotoFlow",
        $"Te enviamos la cotización {e.Number} por {e.MotorcycleDescription}. Total: {Money(e.Total)}. Es válida hasta el {Date(e.ValidUntil)}.");

    public static NotificationContent For(ReservationActivated e) => new(
        "Reservamos tu moto",
        $"La moto {e.MotorcycleDescription} quedó reservada a tu nombre hasta el {DateAndTime(e.ExpiresAt)}. Confirma la compra antes de esa fecha.");

    public static NotificationContent For(ReservationExpired e) => new(
        "Tu reserva venció",
        $"La reserva de {e.MotorcycleDescription} venció sin confirmar la compra. Si todavía te interesa, escríbenos y te ayudamos.");

    public static NotificationContent For(SaleConfirmed e) => new(
        "¡Gracias por tu compra!",
        $"Confirmamos la venta {e.Number}: {e.MotorcycleDescription} por {Money(e.Total)}. Te avisaremos cuando esté lista para entregar.");

    public static NotificationContent For(MotorcycleDelivered e) => new(
        "Entregamos tu moto",
        $"Desde hoy la moto {e.MotorcycleDescription} está registrada a tu nombre. Te esperamos en nuestro taller para su mantenimiento.");

    public static NotificationContent For(SaleCancelled e) => new(
        "Tu venta fue cancelada",
        $"La venta {e.Number} de {e.MotorcycleDescription} fue cancelada. Motivo: {e.Reason}.");

    public static NotificationContent For(ServiceOrderCreated e) => new(
        $"Recibimos tu moto en el taller (orden {e.Number})",
        $"Registramos la orden {e.Number} para tu moto {e.MotorcycleDescription}. Te avisaremos de cada avance.");

    public static NotificationContent? For(ServiceOrderStatusChanged e) =>
        StatusLabels.TryGetValue(e.ToStatus, out var label)
            ? new($"Tu moto está en {label} (orden {e.Number})", $"La orden {e.Number} de tu moto {e.MotorcycleDescription} pasó a {label}.")
            : null;

    public static NotificationContent For(ServiceCompleted e) => new(
        $"Tu moto está lista (orden {e.Number})",
        $"Terminamos el servicio de tu moto {e.MotorcycleDescription}. Ya puedes pasar a retirarla.");

    public static NotificationContent For(ServiceOrderDelivered e) => new(
        "Gracias por confiar en nuestro taller",
        $"Entregamos tu moto {e.MotorcycleDescription} (orden {e.Number}). El trabajo quedó registrado en su historial de mantenimiento.");

    public static NotificationContent For(ServiceOrderCancelled e) => new(
        $"Tu orden de servicio {e.Number} fue cancelada",
        $"Cancelamos la orden {e.Number} de tu moto {e.MotorcycleDescription}. Motivo: {e.Reason}.");

    public static NotificationContent For(TechnicianAssigned e) => new(
        $"Nueva orden asignada: {e.Number}",
        $"Te asignaron la orden de servicio {e.Number}. Revisa el diagnóstico y empieza cuando puedas.");

    public static NotificationContent For(PartReservationPending e) => new(
        $"Repuesto sin stock: {e.PartName}",
        $"Una orden de servicio espera {e.Quantity} unidad(es) de {e.PartName} ({e.PartCode}). Disponible ahora: {e.Available}.");

    public static NotificationContent For(LowStockDetected e) => new(
        $"Stock bajo: {e.PartName}",
        $"Quedan {e.Available} unidad(es) disponibles de {e.PartName} ({e.PartCode}); el mínimo es {e.MinimumStock}.");

    private static string Money(decimal amount) => amount.ToString("C", Bolivia);

    private static string Date(DateTime utc) => new DateTimeOffset(utc, TimeSpan.Zero).ToOffset(BoliviaOffset).ToString("d 'de' MMMM 'de' yyyy", Bolivia);

    private static string DateAndTime(DateTime utc) =>
        new DateTimeOffset(utc, TimeSpan.Zero).ToOffset(BoliviaOffset).ToString("d 'de' MMMM 'a las' HH:mm", Bolivia);
}
