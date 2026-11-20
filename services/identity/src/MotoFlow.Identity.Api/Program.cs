using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.BuildingBlocks.Web;
using MotoFlow.Identity.Api;
using MotoFlow.Identity.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

var keys = SigningKeys.Load(builder.Configuration);
builder.AddMotoFlowWebApi(keys.SigningKey);
builder.Services.AddIdentityServices(builder.Configuration, keys);
builder.Services.AddHealthChecks().AddDbContextCheck<IdentityDbContext>();

var app = builder.Build();
app.UseMotoFlowWebApi();
app.MapDiscoveryEndpoints();
app.MapAuthEndpoints();
app.MapUserEndpoints();

await app.Services.MigrateDatabaseAsync<IdentityDbContext>(DependencyInjection.SeedIdentityAsync);
await app.RunAsync();
