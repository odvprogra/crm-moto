using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.BuildingBlocks.Web;
using MotoFlow.Sales.Api;
using MotoFlow.Sales.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.AddMotoFlowWebApi();
builder.Services.AddSalesServices(builder.Configuration);
builder.Services.AddHealthChecks().AddDbContextCheck<SalesDbContext>();

var app = builder.Build();
app.UseMotoFlowWebApi();
app.MapCustomerEndpoints();
app.MapQuotationEndpoints();
app.MapReservationEndpoints();
app.MapSaleEndpoints();
app.MapOpportunityEndpoints();
app.MapSellerEndpoints();

await app.Services.MigrateDatabaseAsync<SalesDbContext>();
await app.RunAsync();
