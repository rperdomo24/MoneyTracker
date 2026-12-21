using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace MoneyTracker.Infrastructure.Auth;

public class JwtSettings
{
    public string Issuer { get; set; } = "MoneyTracker";
    public string Audience { get; set; } = "MoneyTracker.Clients";
    // Must come from env/user-secrets; never commit a real value.
    public string SigningKey { get; set; } = string.Empty;
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 30;
    public int ChallengeTokenMinutes { get; set; } = 10;

    // Separate audience so an OTP challenge token can never pass as an access token.
    public string ChallengeAudience => Audience + ".otp";

    // Dev-only padding; hosts refuse short keys outside Development.
    public SymmetricSecurityKey CreateKey() => new(Encoding.UTF8.GetBytes(SigningKey.PadRight(32, '0')));
}
