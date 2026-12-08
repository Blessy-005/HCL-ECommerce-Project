using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using ECommerce.API.Models;
using ECommerce.API.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;

namespace ECommerce.Tests;

public class JwtServiceTests
{
    private const string ValidKey = "UnitTest_JwtSigningKey_AtLeast32BytesLong_2026!";
    private const string ValidIssuer = "ECommerce.API";
    private const string ValidAudience = "ECommerce.Client";

    private static JwtService CreateService(Dictionary<string, string?>? overrides = null)
    {
        var settings = new Dictionary<string, string?>
        {
            ["Jwt:Key"] = ValidKey,
            ["Jwt:Issuer"] = ValidIssuer,
            ["Jwt:Audience"] = ValidAudience,
            ["Jwt:ExpiryMinutes"] = "60"
        };

        if (overrides != null)
        {
            foreach (var kv in overrides)
                settings[kv.Key] = kv.Value;
        }

        var config = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        return new JwtService(config);
    }

    private static TokenValidationParameters CreateValidationParameters(
        string key = ValidKey,
        string issuer = ValidIssuer,
        string audience = ValidAudience,
        bool validateLifetime = true)
    {
        return new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = validateLifetime,
            ValidateIssuerSigningKey = true,
            ValidIssuer = issuer,
            ValidAudience = audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
            ClockSkew = TimeSpan.Zero
        };
    }

    [Fact]
    public void GenerateToken_ValidUser_ShouldIncludeRequiredClaimsAndValidSignature()
    {
        var service = CreateService();
        var user = new User
        {
            UserId = 42,
            FullName = "Alice Admin",
            Email = "alice@example.com"
        };

        var token = service.GenerateToken(user, "Admin");

        var handler = new JwtSecurityTokenHandler();
        var principal = handler.ValidateToken(token, CreateValidationParameters(), out var validatedToken);
        var jwt = Assert.IsType<JwtSecurityToken>(validatedToken);

        Assert.Equal(ValidIssuer, jwt.Issuer);
        Assert.Equal(ValidAudience, jwt.Audiences.Single());
        Assert.True(jwt.ValidTo > DateTime.UtcNow.AddMinutes(55));
        Assert.Equal("42", principal.FindFirstValue(ClaimTypes.NameIdentifier));
        Assert.Equal("alice@example.com", principal.FindFirstValue(ClaimTypes.Email));
        Assert.Equal("Admin", principal.FindFirstValue(ClaimTypes.Role));
        Assert.Contains(jwt.Claims, c => c.Type == JwtRegisteredClaimNames.Sub && c.Value == "42");
    }

    [Theory]
    [InlineData("not-a-jwt")]
    [InlineData("abc.def")]
    [InlineData("")]
    public void ValidateToken_MalformedOrInvalidToken_ShouldThrow(string malformedToken)
    {
        var handler = new JwtSecurityTokenHandler();

        Assert.ThrowsAny<Exception>(() =>
            handler.ValidateToken(malformedToken, CreateValidationParameters(), out _));
    }

    [Fact]
    public void ValidateToken_WrongSignatureKey_ShouldThrowSecurityTokenInvalidSignatureException()
    {
        var service = CreateService();
        var token = service.GenerateToken(new User
        {
            UserId = 1,
            FullName = "Test",
            Email = "test@example.com"
        }, "Customer");

        var handler = new JwtSecurityTokenHandler();
        var wrongParams = CreateValidationParameters(key: "Different_SigningKey_AlsoAtLeast32BytesLong_2026!");

        Assert.ThrowsAny<SecurityTokenException>(() =>
            handler.ValidateToken(token, wrongParams, out _));
    }

    [Fact]
    public void ValidateToken_WrongIssuerOrAudience_ShouldThrow()
    {
        var service = CreateService();
        var token = service.GenerateToken(new User
        {
            UserId = 1,
            FullName = "Test",
            Email = "test@example.com"
        }, "Customer");

        var handler = new JwtSecurityTokenHandler();

        Assert.Throws<SecurityTokenInvalidIssuerException>(() =>
            handler.ValidateToken(token, CreateValidationParameters(issuer: "Wrong.Issuer"), out _));

        Assert.Throws<SecurityTokenInvalidAudienceException>(() =>
            handler.ValidateToken(token, CreateValidationParameters(audience: "Wrong.Audience"), out _));
    }

    [Fact]
    public void ValidateToken_ExpiredToken_ShouldThrowSecurityTokenExpiredException()
    {
        var handler = new JwtSecurityTokenHandler();
        var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(ValidKey));
        var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

        var expiredJwt = new JwtSecurityToken(
            issuer: ValidIssuer,
            audience: ValidAudience,
            claims: new[] { new Claim(ClaimTypes.NameIdentifier, "1") },
            notBefore: DateTime.UtcNow.AddMinutes(-10),
            expires: DateTime.UtcNow.AddMinutes(-5),
            signingCredentials: credentials);

        var expiredTokenString = handler.WriteToken(expiredJwt);

        Assert.Throws<SecurityTokenExpiredException>(() =>
            handler.ValidateToken(expiredTokenString, CreateValidationParameters(), out _));
    }
}
