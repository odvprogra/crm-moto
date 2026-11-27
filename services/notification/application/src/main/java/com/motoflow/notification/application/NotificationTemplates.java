package com.motoflow.notification.application;

import com.motoflow.contracts.inventory.InventoryEvents.LowStockDetected;
import com.motoflow.contracts.inventory.InventoryEvents.PartReservationPending;
import com.motoflow.contracts.sales.SalesEvents.MotorcycleDelivered;
import com.motoflow.contracts.sales.SalesEvents.OpportunityAssigned;
import com.motoflow.contracts.sales.SalesEvents.OpportunityFollowUpDue;
import com.motoflow.contracts.sales.SalesEvents.QuotationSent;
import com.motoflow.contracts.sales.SalesEvents.ReservationActivated;
import com.motoflow.contracts.sales.SalesEvents.ReservationExpired;
import com.motoflow.contracts.sales.SalesEvents.ReservationRejected;
import com.motoflow.contracts.sales.SalesEvents.SaleCancelled;
import com.motoflow.contracts.sales.SalesEvents.SaleConfirmed;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceCompleted;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceOrderCancelled;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceOrderCreated;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceOrderDelivered;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceOrderStatusChanged;
import com.motoflow.contracts.workshop.WorkshopEvents.TechnicianAssigned;
import com.motoflow.notification.domain.NotificationContent;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/** Textos de los avisos. Montos y fechas con el formato de Bolivia (es-BO, UTC-4). */
public final class NotificationTemplates {
    private static final Locale SPANISH = Locale.forLanguageTag("es-BO");
    private static final ZoneOffset BOLIVIA = ZoneOffset.ofHours(-4);
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d 'de' MMMM 'de' yyyy", SPANISH).withZone(BOLIVIA);
    private static final DateTimeFormatter DATE_AND_TIME = DateTimeFormatter.ofPattern("d 'de' MMMM 'a las' HH:mm", SPANISH).withZone(BOLIVIA);

    private static final Map<String, String> STATUS_LABELS = Map.of(
            "diagnosis", "DIAGNÓSTICO",
            "in_progress", "EN PROCESO",
            "waiting_for_parts", "EN ESPERA DE REPUESTO",
            "quality_control", "CONTROL DE CALIDAD");

    private NotificationTemplates() {
    }

    public static NotificationContent forCustomer(QuotationSent e) {
        return new NotificationContent(
                "Tu cotización " + e.number() + " de MotoFlow",
                "Te enviamos la cotización " + e.number() + " por " + e.motorcycleDescription() + ". Total: " + money(e.total())
                        + ". Es válida hasta el " + date(e.validUntil()) + ". Tu asesor es " + e.sellerName() + ".");
    }

    public static NotificationContent forCustomer(ReservationActivated e) {
        return new NotificationContent(
                "Reservamos tu moto",
                "La moto " + e.motorcycleDescription() + " quedó reservada a tu nombre hasta el " + dateAndTime(e.expiresAt())
                        + ". Confirma la compra con " + e.sellerName() + " antes de esa fecha.");
    }

    public static NotificationContent forCustomer(ReservationExpired e) {
        return new NotificationContent(
                "Tu reserva venció",
                "La reserva de " + e.motorcycleDescription()
                        + " venció sin confirmar la compra. Si todavía te interesa, escríbenos y te ayudamos.");
    }

    public static NotificationContent forCustomer(SaleConfirmed e) {
        return new NotificationContent(
                "¡Gracias por tu compra!",
                "Confirmamos la venta " + e.number() + ": " + e.motorcycleDescription() + " por " + money(e.total()) + ". "
                        + e.sellerName() + " te avisará cuando esté lista para entregar.");
    }

    public static NotificationContent forCustomer(MotorcycleDelivered e) {
        return new NotificationContent(
                "Entregamos tu moto",
                "Desde hoy la moto " + e.motorcycleDescription()
                        + " está registrada a tu nombre. Te esperamos en nuestro taller para su mantenimiento.");
    }

    public static NotificationContent forCustomer(SaleCancelled e) {
        return new NotificationContent(
                "Tu venta fue cancelada",
                "La venta " + e.number() + " de " + e.motorcycleDescription() + " fue cancelada. Motivo: " + e.reason() + ".");
    }

    public static NotificationContent forSeller(OpportunityAssigned e) {
        return new NotificationContent(
                "Nueva oportunidad asignada: " + e.number(),
                "Te asignaron la oportunidad " + e.number() + " de " + e.customerName()
                        + ". Contacta al cliente y registra la actividad.");
    }

    public static NotificationContent forSeller(OpportunityFollowUpDue e) {
        return new NotificationContent(
                "Seguimiento pendiente: " + e.number() + " (" + e.customerName() + ")",
                "Tienes programada la próxima acción para " + e.customerName() + " el " + dateAndTime(e.dueAt()) + ": " + e.note());
    }

    public static NotificationContent forSeller(ReservationActivated e) {
        return new NotificationContent(
                "Reserva activa: " + e.motorcycleDescription(),
                "La unidad " + e.motorcycleDescription() + " quedó reservada hasta el " + dateAndTime(e.expiresAt())
                        + ". Confirma la venta antes de que venza.");
    }

    public static NotificationContent forSeller(ReservationExpired e) {
        return new NotificationContent(
                "Venció una reserva: " + e.motorcycleDescription(),
                "La reserva de " + e.motorcycleDescription()
                        + " venció sin venta y la unidad volvió a estar disponible. Contacta al cliente para retomar la oportunidad.");
    }

    public static NotificationContent forSeller(ReservationRejected e) {
        return new NotificationContent(
                "Reserva rechazada: " + e.motorcycleDescription(),
                "No se pudo reservar " + e.motorcycleDescription() + " (" + e.reason()
                        + "). La cotización volvió a quedar abierta para que elijas otra unidad.");
    }

    public static NotificationContent forCustomer(ServiceOrderCreated e) {
        return new NotificationContent(
                "Recibimos tu moto en el taller (orden " + e.number() + ")",
                "Registramos la orden " + e.number() + " para tu moto " + e.motorcycleDescription() + ". Te avisaremos de cada avance.");
    }

    /** Solo los estados intermedios generan correo; los demás tienen su propio aviso. */
    public static Optional<NotificationContent> forCustomer(ServiceOrderStatusChanged e) {
        return Optional.ofNullable(STATUS_LABELS.get(e.toStatus())).map(label -> new NotificationContent(
                "Tu moto está en " + label + " (orden " + e.number() + ")",
                "La orden " + e.number() + " de tu moto " + e.motorcycleDescription() + " pasó a " + label + "."));
    }

    public static NotificationContent forCustomer(ServiceCompleted e) {
        return new NotificationContent(
                "Tu moto está lista (orden " + e.number() + ")",
                "Terminamos el servicio de tu moto " + e.motorcycleDescription() + ". Ya puedes pasar a retirarla.");
    }

    public static NotificationContent forCustomer(ServiceOrderDelivered e) {
        return new NotificationContent(
                "Gracias por confiar en nuestro taller",
                "Entregamos tu moto " + e.motorcycleDescription() + " (orden " + e.number()
                        + "). El trabajo quedó registrado en su historial de mantenimiento.");
    }

    public static NotificationContent forCustomer(ServiceOrderCancelled e) {
        return new NotificationContent(
                "Tu orden de servicio " + e.number() + " fue cancelada",
                "Cancelamos la orden " + e.number() + " de tu moto " + e.motorcycleDescription() + ". Motivo: " + e.reason() + ".");
    }

    public static NotificationContent forTechnician(TechnicianAssigned e) {
        return new NotificationContent(
                "Nueva orden asignada: " + e.number(),
                "Te asignaron la orden de servicio " + e.number() + ". Revisa el diagnóstico y empieza cuando puedas.");
    }

    public static NotificationContent forStaff(PartReservationPending e) {
        return new NotificationContent(
                "Repuesto sin stock: " + e.partName(),
                "Una orden de servicio espera " + e.quantity() + " unidad(es) de " + e.partName() + " (" + e.partCode()
                        + "). Disponible ahora: " + e.available() + ".");
    }

    public static NotificationContent forStaff(LowStockDetected e) {
        return new NotificationContent(
                "Stock bajo: " + e.partName(),
                "Quedan " + e.available() + " unidad(es) disponibles de " + e.partName() + " (" + e.partCode()
                        + "); el mínimo es " + e.minimumStock() + ".");
    }

    /** Igual que .NET con es-BO: "Bs12.345,50", "-Bs50,00". */
    static String money(BigDecimal amount) {
        var symbols = new DecimalFormatSymbols(SPANISH);
        symbols.setDecimalSeparator(',');
        symbols.setGroupingSeparator('.');
        var format = new DecimalFormat("#,##0.00", symbols);
        format.setRoundingMode(RoundingMode.HALF_UP);
        var rounded = amount.setScale(2, RoundingMode.HALF_UP);
        var text = "Bs" + format.format(rounded.abs());
        return rounded.signum() < 0 ? "-" + text : text;
    }

    static String date(Instant utc) {
        return DATE.format(utc);
    }

    static String dateAndTime(Instant utc) {
        return DATE_AND_TIME.format(utc);
    }
}
