using System.Reflection;
using FluentValidation;
using Microsoft.Extensions.DependencyInjection;

namespace MotoFlow.BuildingBlocks.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplicationLayer(this IServiceCollection services, params Assembly[] assemblies)
    {
        services.AddMediatR(cfg =>
        {
            cfg.RegisterServicesFromAssemblies(assemblies);
            cfg.AddOpenBehavior(typeof(ValidationBehavior<,>));
        });
        services.AddValidatorsFromAssemblies(assemblies, includeInternalTypes: true);
        services.AddScoped<IDomainEventDispatcher, DomainEventDispatcher>();
        services.AddScoped<ICorrelationContext, CorrelationContext>();
        services.AddSingleton(TimeProvider.System);

        var handlerTypes = assemblies
            .SelectMany(a => a.GetTypes())
            .Where(t => t is { IsAbstract: false, IsClass: true } && typeof(IDomainEventHandler).IsAssignableFrom(t));
        foreach (var handlerType in handlerTypes)
        {
            services.AddScoped(typeof(IDomainEventHandler), handlerType);
        }

        return services;
    }
}
