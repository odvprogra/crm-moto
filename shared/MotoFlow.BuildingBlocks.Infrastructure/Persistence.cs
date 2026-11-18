using System.Data.Common;
using Dapper;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MotoFlow.BuildingBlocks.Application;
using Npgsql;

namespace MotoFlow.BuildingBlocks.Infrastructure;

public interface IDbConnectionFactory
{
    Task<DbConnection> OpenAsync(CancellationToken cancellationToken);
}

public sealed class NpgsqlConnectionFactory : IDbConnectionFactory
{
    private readonly string _connectionString;

    static NpgsqlConnectionFactory() => DefaultTypeMap.MatchNamesWithUnderscores = true;

    public NpgsqlConnectionFactory(string connectionString) => _connectionString = connectionString;

    public async Task<DbConnection> OpenAsync(CancellationToken cancellationToken)
    {
        var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        return connection;
    }
}

public static class PersistenceExtensions
{
    public static IServiceCollection AddMotoFlowPersistence<TContext>(this IServiceCollection services, IConfiguration configuration)
        where TContext : MotoFlowDbContext
    {
        var connectionString = configuration.GetConnectionString("Default")
            ?? throw new InvalidOperationException("Missing connection string 'Default'.");

        services.AddDbContext<TContext>(options => options
            .UseNpgsql(connectionString)
            .UseSnakeCaseNamingConvention());
        services.AddScoped<IUnitOfWork>(sp => sp.GetRequiredService<TContext>());
        services.AddSingleton<IDbConnectionFactory>(new NpgsqlConnectionFactory(connectionString));
        return services;
    }

    public static async Task MigrateDatabaseAsync<TContext>(
        this IServiceProvider services,
        Func<IServiceProvider, CancellationToken, Task>? seed = null)
        where TContext : DbContext
    {
        const int maxAttempts = 10;
        using var scope = services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<TContext>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Migrations");

        for (var attempt = 1; ; attempt++)
        {
            try
            {
                await context.Database.MigrateAsync();
                break;
            }
            catch (NpgsqlException exception) when (attempt < maxAttempts)
            {
                logger.LogWarning(exception, "Database not ready (attempt {Attempt}/{Max}). Retrying in 3 seconds.", attempt, maxAttempts);
                await Task.Delay(TimeSpan.FromSeconds(3));
            }
        }

        if (seed is not null)
        {
            await seed(scope.ServiceProvider, CancellationToken.None);
        }
    }
}
