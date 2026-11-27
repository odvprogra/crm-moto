using Dapper;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Identity.Application;

namespace MotoFlow.Identity.Infrastructure;

internal sealed class UserRow
{
    public Guid Id { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string[] Roles { get; init; } = [];
    public bool IsActive { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime? LastLoginAt { get; init; }

    public UserDto ToDto() => new(Id, FullName, Email, Roles, IsActive, CreatedAt, LastLoginAt);
}

internal sealed class UserQueries(IDbConnectionFactory connections) :
    IRequestHandler<ListUsersQuery, PagedList<UserDto>>,
    IRequestHandler<GetUserQuery, UserDto?>,
    IRequestHandler<GetSessionStateQuery, SessionStateDto?>
{
    private const string Columns = "id, full_name, email, roles, is_active, created_at, last_login_at";

    public async Task<PagedList<UserDto>> Handle(ListUsersQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var parameters = new { search = Sql.Like(query.Search), limit = query.Page.Size, offset = query.Page.Offset };
        const string filter = "WHERE (@search::text IS NULL OR full_name ILIKE @search OR email ILIKE @search)";

        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM users {filter}", parameters);
        var rows = await connection.QueryAsync<UserRow>(
            $"SELECT {Columns} FROM users {filter} ORDER BY full_name LIMIT @limit OFFSET @offset", parameters);

        return PagedList<UserDto>.Create(rows.Select(r => r.ToDto()).ToList(), query.Page, total);
    }

    public async Task<UserDto?> Handle(GetUserQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var row = await connection.QuerySingleOrDefaultAsync<UserRow>(
            $"SELECT {Columns} FROM users WHERE id = @id", new { id = query.UserId });
        return row?.ToDto();
    }

    public async Task<SessionStateDto?> Handle(GetSessionStateQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        return await connection.QuerySingleOrDefaultAsync<SessionStateDto>(
            "SELECT is_active AS isactive, token_version AS tokenversion FROM users WHERE id = @id",
            new { id = query.UserId });
    }
}
