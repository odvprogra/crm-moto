namespace MotoFlow.BuildingBlocks.Application;

public static class Roles
{
    public const string Admin = "Admin";
    public const string Sales = "Sales";
    public const string Receptionist = "Receptionist";
    public const string Technician = "Technician";
    public const string WorkshopManager = "WorkshopManager";

    public static readonly IReadOnlyList<string> All = [Admin, Sales, Receptionist, Technician, WorkshopManager];
}
