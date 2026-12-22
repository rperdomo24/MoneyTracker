using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

using MoneyTracker.Application.Constants;
using MoneyTracker.Application.Interfaces;

namespace MoneyTracker.Infrastructure.Auth;

public class JwtTokenService(IOptions<JwtSettings> options) : ITokenService
{
    private readonly JwtSettings _s = options.Value;
    private readonly JwtSecurityTokenHandler _handler = new() { MapInboundClaims = false };

    public TimeSpan RefreshTokenLifetime => TimeSpan.FromDays(_s.RefreshTokenDays);

    public (string Token, DateTime ExpiresAtUtc) CreateAccessToken(Guid userId, Guid tenantId, string? email, string? displayName)
    {
        var claims = new List<Claim>
        {
            new("sub", userId.ToString()),
            new(CustomClaimTypes.TenantId, tenantId.ToString()),
            new("jti", Guid.NewGuid().ToString())
        };
        if (!string.IsNullOrEmpty(email)) claims.Add(new Claim("email", email));
        if (!string.IsNullOrEmpty(displayName)) claims.Add(new Claim("display_name", displayName));
        return Write(_s.Audience, claims, TimeSpan.FromMinutes(_s.AccessTokenMinutes));
    }

    public (string Token, DateTime ExpiresAtUtc) CreateChallengeToken(Guid userId)
        => Write(_s.ChallengeAudience, [new Claim("sub", userId.ToString())], TimeSpan.FromMinutes(_s.ChallengeTokenMinutes));

    public Guid? ValidateChallengeToken(string token)
    {
        try
        {
            var principal = _handler.ValidateToken(token, new TokenValidationParameters
            {
                ValidIssuer = _s.Issuer,
                ValidAudience = _s.ChallengeAudience,
                IssuerSigningKey = _s.CreateKey(),
                ClockSkew = TimeSpan.FromSeconds(30)
            }, out _);
            return Guid.TryParse(principal.FindFirstValue("sub"), out var id) ? id : null;
        }
        catch (Exception ex) when (ex is SecurityTokenException or ArgumentException)
        {
            return null;
        }
    }

    private (string Token, DateTime ExpiresAtUtc) Write(string audience, IEnumerable<Claim> claims, TimeSpan lifetime)
    {
        var expires = DateTime.UtcNow.Add(lifetime);
        var token = new JwtSecurityToken(_s.Issuer, audience, claims, DateTime.UtcNow, expires,
            new SigningCredentials(_s.CreateKey(), SecurityAlgorithms.HmacSha256));
        return (_handler.WriteToken(token), expires);
    }
}
