using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.BuildingBlocks.Web;
using MotoFlow.Workshop.Api;
using MotoFlow.Workshop.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.AddMotoFlowWebApi();
builder.Services.AddWorkshopServices(builder.Configuration);
builder.Services.AddHealthChecks().AddDbContextCheck<WorkshopDbContext>();

var app = builder.Build();
app.UseMotoFlowWebApi();
app.MapServiceOrderEndpoints();
app.MapWorkshopSupportEndpoints();

await app.Services.MigrateDatabaseAsync<WorkshopDbContext>();
await app.RunAsync();
