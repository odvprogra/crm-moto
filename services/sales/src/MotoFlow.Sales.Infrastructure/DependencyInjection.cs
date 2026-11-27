using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Sales.Application;

namespace MotoFlow.Sales.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddSalesServices(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddApplicationLayer(typeof(CreateQuotationCommand).Assembly, typeof(DependencyInjection).Assembly);
        services.AddMotoFlowPersistence<SalesDbContext>(configuration);
        services.AddMotoFlowMessaging<SalesDbContext>(configuration, "sales", bus =>
        {
            bus.AddConsumer<MotorcycleReservedConsumer>();
            bus.AddConsumer<MotorcycleReservationRejectedConsumer>();
            bus.AddConsumer<MotorcycleSoldConsumer>();
            bus.AddConsumer<MotorcycleReleasedConsumer>();
            bus.AddConsumer<OwnerAssignedConsumer>();
            bus.AddConsumer<UserRegisteredConsumer>();
            bus.AddConsumer<UserRoleChangedConsumer>();
            bus.AddConsumer<UserDeactivatedConsumer>();
        });

        services.AddSingleton(new SalesSettings(
            configuration.GetValue("Sales:QuotationValidityDays", 7),
            configuration.GetValue("Sales:ReservationExpirationHours", 48)));

        services.AddScoped<ICustomerRepository, CustomerRepository>();
        services.AddScoped<IQuotationRepository, QuotationRepository>();
        services.AddScoped<IReservationRepository, ReservationRepository>();
        services.AddScoped<ISaleRepository, SaleRepository>();
        services.AddScoped<IOpportunityRepository, OpportunityRepository>();
        services.AddScoped<ISellerRepository, SellerRepository>();
        services.AddScoped<SellerResolver>();

        services.AddSingleton<IPaymentMethodStrategy, CashPayment>();
        services.AddSingleton<IPaymentMethodStrategy, TransferPayment>();
        services.AddSingleton<IPaymentMethodStrategy, CardPayment>();
        services.AddSingleton<IPaymentSimulator, PaymentSimulator>();

        services.AddTransient<ForwardAuthorizationHandler>();
        services.AddHttpClient<IMotorcycleCatalog, MotorcycleCatalogClient>(client =>
                client.BaseAddress = new Uri(configuration["Services:Motorcycle"] ?? "http://localhost:5103"))
            .AddHttpMessageHandler<ForwardAuthorizationHandler>();

        services.AddHostedService<ExpirationWorker>();
        return services;
    }
}
