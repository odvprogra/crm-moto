using System.Globalization;
using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using MotoFlow.Identity.Application;
using MotoFlow.Identity.Domain;

namespace MotoFlow.Identity.Infrastructure;

public sealed record JsonWebKeyDto(string Kty, string Use, string Alg, string Kid, string N, string E);

public sealed class SigningKeys
{
    private SigningKeys(RsaSecurityKey signingKey, JsonWebKeyDto publicKey)
    {
        SigningKey = signingKey;
        PublicKey = publicKey;
    }

    public RsaSecurityKey SigningKey { get; }
    public JsonWebKeyDto PublicKey { get; }

    public static SigningKeys Load(IConfiguration configuration)
    {
        var path = configuration["Jwt:PrivateKeyPath"] ?? Path.Combine(AppContext.BaseDirectory, "keys", "jwt-private.pem");
        var rsa = RSA.Create(2048);
        if (File.Exists(path))
        {
            rsa.ImportFromPem(File.ReadAllText(path));
        }
        else
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path) ?? ".");
            File.WriteAllText(path, rsa.ExportRSAPrivateKeyPem());
        }

        var parameters = rsa.ExportParameters(includePrivateParameters: false);
        var modulus = parameters.Modulus ?? [];
        var exponent = parameters.Exponent ?? [];
        var keyId = Base64UrlEncoder.Encode(SHA256.HashData(modulus))[..16];

        return new SigningKeys(
            new RsaSecurityKey(rsa) { KeyId = keyId },
            new JsonWebKeyDto("RSA", "sig", SecurityAlgorithms.RsaSha256, keyId, Base64UrlEncoder.Encode(modulus), Base64UrlEncoder.Encode(exponent)));
    }
}

internal sealed class JwtTokenIssuer(SigningKeys keys, IConfiguration configuration, TimeProvider clock) : ITokenIssuer
{
    private readonly JsonWebTokenHandler _handler = new();

    public IssuedToken Issue(User user)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var expiresAt = now.AddHours(configuration.GetValue("Jwt:ExpirationHours", 8));
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Name, user.FullName),
            new(JwtRegisteredClaimNames.Email, user.Email.Value),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new("ver", user.TokenVersion.ToString(CultureInfo.InvariantCulture)),
        };
        claims.AddRange(user.Roles.Select(role => new Claim("role", role)));

        var token = _handler.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = configuration["Jwt:Issuer"] ?? "motoflow-identity",
            Audience = configuration["Jwt:Audience"] ?? "motoflow-api",
            Subject = new ClaimsIdentity(claims),
            IssuedAt = now,
            NotBefore = now,
            Expires = expiresAt,
            SigningCredentials = new SigningCredentials(keys.SigningKey, SecurityAlgorithms.RsaSha256),
        });

        return new IssuedToken(token, expiresAt);
    }
}

internal sealed class AspNetPasswordHasher : Application.IPasswordHasher
{
    private static readonly object Owner = new();
    private readonly PasswordHasher<object> _hasher = new();

    public string Hash(string password) => _hasher.HashPassword(Owner, password);

    public bool Verify(string passwordHash, string password) =>
        _hasher.VerifyHashedPassword(Owner, passwordHash, password) != PasswordVerificationResult.Failed;
}
