using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.BuildingBlocks.Web;
using MotoFlow.Notifications.Application;
using MotoFlow.Notifications.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.AddMotoFlowWebApi();
builder.Services.AddNotificationServices(builder.Configuration);
builder.Services.AddHealthChecks().AddDbContextCheck<NotificationDbContext>();

var app = builder.Build();
app.UseMotoFlowWebApi();

var notifications = app.MapGroup("/api/v1/notifications").WithTags("Notificaciones");

notifications.MapGet("/", async ([AsParameters] PageQuery page, bool? unreadOnly, ICurrentUser user, ISender sender, CancellationToken ct) =>
{
    var roles = Roles.All.Where(user.IsInRole).ToList();
    return Results.Ok(await sender.Send(new ListMyNotificationsQuery(page.ToRequest(), user.UserId, roles, unreadOnly ?? false), ct));
});

notifications.MapPost("/{id:guid}/read", async (Guid id, ISender sender, CancellationToken ct) =>
{
    await sender.Send(new MarkNotificationReadCommand(id), ct);
    return Results.NoContent();
});

notifications.MapGet("/sent", async (
        [AsParameters] PageQuery page, string? channel, string? status, Guid? customerId, ISender sender, CancellationToken ct) =>
    Results.Ok(await sender.Send(new ListSentNotificationsQuery(page.ToRequest(), channel, status, customerId), ct)))
    .RequireRoles(Roles.Admin);

await app.Services.MigrateDatabaseAsync<NotificationDbContext>();
await app.RunAsync();
