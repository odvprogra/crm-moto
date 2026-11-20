using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.BuildingBlocks.Web;
using MotoFlow.Motorcycles.Api;
using MotoFlow.Motorcycles.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.AddMotoFlowWebApi();
builder.Services.AddMotorcycleServices(builder.Configuration);
builder.Services.AddHealthChecks().AddDbContextCheck<MotorcycleDbContext>();

var app = builder.Build();
app.UseMotoFlowWebApi();
app.MapCatalogEndpoints();
app.MapUnitEndpoints();

await app.Services.MigrateDatabaseAsync<MotorcycleDbContext>(DependencyInjection.SeedMotorcyclesAsync);
await app.RunAsync();
