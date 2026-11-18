using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using MediatR;
using MotoFlow.Sales.Application;
using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Infrastructure;

internal sealed class ForwardAuthorizationHandler(IHttpContextAccessor accessor) : DelegatingHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var authorization = accessor.HttpContext?.Request.Headers.Authorization.ToString();
        if (!string.IsNullOrEmpty(authorization))
        {
            request.Headers.TryAddWithoutValidation("Authorization", authorization);
        }
        return base.SendAsync(request, cancellationToken);
    }
}

internal sealed class MotorcycleCatalogClient(HttpClient http) : IMotorcycleCatalog
{
    private sealed record UnitResponse(Guid Id, string Identifier, string Description, string Color, decimal? Price, string Status);

    public async Task<CatalogUnit?> GetUnitAsync(Guid unitId, CancellationToken cancellationToken)
    {
        using var response = await http.GetAsync($"/api/v1/motorcycles/{unitId}", cancellationToken);
        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }

        response.EnsureSuccessStatusCode();
        var unit = await response.Content.ReadFromJsonAsync<UnitResponse>(cancellationToken)
            ?? throw new InvalidOperationException("Motorcycle service returned an empty body.");
        return new CatalogUnit(unit.Id, unit.Identifier, unit.Description, unit.Color, unit.Price ?? 0, unit.Status);
    }
}

internal interface IPaymentMethodStrategy
{
    PaymentMethod Method { get; }

    SimulatedPayment Process(string? reference, decimal amount);
}

internal sealed class CashPayment : IPaymentMethodStrategy
{
    public PaymentMethod Method => PaymentMethod.Cash;

    public SimulatedPayment Process(string? reference, decimal amount) =>
        new(Method, $"EFE-{DateTime.UtcNow:yyyyMMddHHmmss}", true, "Pago en efectivo registrado.");
}

internal sealed class TransferPayment : IPaymentMethodStrategy
{
    public PaymentMethod Method => PaymentMethod.Transfer;

    public SimulatedPayment Process(string? reference, decimal amount) =>
        string.IsNullOrWhiteSpace(reference)
            ? new(Method, string.Empty, false, "Indica el número de la transferencia bancaria.")
            : new(Method, reference.Trim(), true, "Transferencia verificada (simulado).");
}

internal sealed class CardPayment : IPaymentMethodStrategy
{
    public PaymentMethod Method => PaymentMethod.Card;

    public SimulatedPayment Process(string? reference, decimal amount)
    {
        var lastDigits = reference?.Trim() ?? string.Empty;
        if (lastDigits.Length != 4 || !lastDigits.All(char.IsDigit))
        {
            return new(Method, string.Empty, false, "Indica los 4 últimos dígitos de la tarjeta.");
        }

        return lastDigits == "0000"
            ? new(Method, $"****{lastDigits}", false, "La tarjeta fue rechazada (simulado). Prueba con otro medio de pago.")
            : new(Method, $"****{lastDigits}", true, "Pago con tarjeta aprobado (simulado).");
    }
}

internal sealed class PaymentSimulator(IEnumerable<IPaymentMethodStrategy> strategies) : IPaymentSimulator
{
    public SimulatedPayment Process(PaymentMethod method, string? reference, decimal amount) =>
        strategies.Single(strategy => strategy.Method == method).Process(reference, amount);
}

internal sealed class ExpirationWorker(
    IServiceScopeFactory scopes,
    IConfiguration configuration,
    ILogger<ExpirationWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var interval = TimeSpan.FromSeconds(Math.Max(5, configuration.GetValue("Sales:ExpirationCheckSeconds", 60)));
        using var timer = new PeriodicTimer(interval);

        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                using var scope = scopes.CreateScope();
                var sender = scope.ServiceProvider.GetRequiredService<ISender>();
                var reservations = await sender.Send(new ExpireDueReservationsCommand(), stoppingToken);
                var quotations = await sender.Send(new ExpireDueQuotationsCommand(), stoppingToken);
                if (reservations + quotations > 0)
                {
                    logger.LogInformation("Expired {Reservations} reservations and {Quotations} quotations", reservations, quotations);
                }
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogError(exception, "Expiration check failed");
            }
        }
    }
}
