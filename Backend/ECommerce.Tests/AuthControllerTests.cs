using ECommerce.API.Controllers;
using ECommerce.API.Data;
using ECommerce.API.DTOs;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Xunit;

namespace ECommerce.Tests;

public class AuthControllerTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ECommerceDbContext _context;
    private readonly AuthController _controller;

    private const string JwtKey =
        "0123456789012345678901234567890123456789012345678901234567890123";

    public AuthControllerTests()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<ECommerceDbContext>()
            .UseSqlite(_connection)
            .Options;

        _context = new ECommerceDbContext(options);
        _context.Database.EnsureCreated();

        _context.Roles.AddRange(
            new Role { RoleName = "Admin" },
            new Role { RoleName = "Customer" }
        );

        _context.SaveChanges();

        var settings = new Dictionary<string, string?>
        {
            ["Jwt:Key"] = JwtKey,
            ["Jwt:Issuer"] = "ECommerce.API",
            ["Jwt:Audience"] = "ECommerce.Client"
        };

        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(settings)
            .Build();

        _controller = new AuthController(_context, configuration);
    }

    [Fact]
    public async Task Register_ValidUser_ShouldCreateCustomer()
    {
        var request = new RegisterRequestDto
        {
            FullName = "Test Customer",
            Email = "TEST@EXAMPLE.COM",
            Password = "Password@123"
        };

        var result = await _controller.Register(request);

        var response = Assert.IsType<OkObjectResult>(result.Result);
        var authResponse = Assert.IsType<AuthResponseDto>(response.Value);

        var savedUser = await _context.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Email == "test@example.com");

        Assert.NotNull(savedUser);
        Assert.Equal("Test Customer", savedUser.FullName);
        Assert.Equal("Customer", savedUser.Role.RoleName);
        Assert.NotEqual("Password@123", savedUser.PasswordHash);

        Assert.Equal("test@example.com", authResponse.Email);
        Assert.Equal("Customer", authResponse.Role);
        Assert.False(string.IsNullOrWhiteSpace(authResponse.Token));
    }

    [Fact]
    public async Task Register_DuplicateEmail_ShouldReturnConflict()
    {
        var role = await _context.Roles
            .FirstAsync(r => r.RoleName == "Customer");

        var existingUser = new User
        {
            FullName = "Existing Customer",
            Email = "existing@example.com",
            PasswordHash = "existing-hash",
            RoleId = role.RoleId,
            CreatedAt = DateTime.UtcNow
        };

        _context.Users.Add(existingUser);
        await _context.SaveChangesAsync();

        var request = new RegisterRequestDto
        {
            FullName = "Another Customer",
            Email = "EXISTING@EXAMPLE.COM",
            Password = "Password@123"
        };

        var result = await _controller.Register(request);

        Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Equal(1, await _context.Users.CountAsync());
    }

    [Fact]
    public async Task Register_MissingCustomerRole_ShouldReturn500()
    {
        var customerRole = await _context.Roles
            .FirstAsync(r => r.RoleName == "Customer");

        _context.Roles.Remove(customerRole);
        await _context.SaveChangesAsync();

        var request = new RegisterRequestDto
        {
            FullName = "Test Customer",
            Email = "test@example.com",
            Password = "Password@123"
        };

        var result = await _controller.Register(request);

        var response = Assert.IsType<ObjectResult>(result.Result);
        Assert.Equal(500, response.StatusCode);
    }

    [Fact]
    public async Task Login_ValidCredentials_ShouldReturnToken()
    {
        var role = await _context.Roles
            .FirstAsync(r => r.RoleName == "Customer");

        var user = new User
        {
            FullName = "Login Customer",
            Email = "login@example.com",
            RoleId = role.RoleId,
            CreatedAt = DateTime.UtcNow
        };

        var hasher = new PasswordHasher<User>();
        user.PasswordHash = hasher.HashPassword(
            user, "Password@123");

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        var request = new LoginRequestDto
        {
            Email = "LOGIN@EXAMPLE.COM",
            Password = "Password@123"
        };

        var result = await _controller.Login(request);

        var response = Assert.IsType<OkObjectResult>(result.Result);
        var authResponse = Assert.IsType<AuthResponseDto>(response.Value);

        Assert.Equal("login@example.com", authResponse.Email);
        Assert.Equal("Customer", authResponse.Role);

        var tokenHandler = new JwtSecurityTokenHandler();
        var jwt = tokenHandler.ReadJwtToken(authResponse.Token);

        Assert.Equal("ECommerce.API", jwt.Issuer);
        Assert.Equal("ECommerce.Client", jwt.Audiences.Single());
        Assert.Contains(jwt.Claims, c =>
            c.Type == ClaimTypes.Role && c.Value == "Customer");
    }

    [Fact]
    public async Task Login_InvalidPassword_ShouldReturnUnauthorized()
    {
        var role = await _context.Roles
            .FirstAsync(r => r.RoleName == "Customer");

        var user = new User
        {
            FullName = "Login Customer",
            Email = "login@example.com",
            RoleId = role.RoleId,
            CreatedAt = DateTime.UtcNow
        };

        var hasher = new PasswordHasher<User>();
        user.PasswordHash = hasher.HashPassword(
            user, "Password@123");

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        var request = new LoginRequestDto
        {
            Email = "login@example.com",
            Password = "WrongPassword@123"
        };

        var result = await _controller.Login(request);

        Assert.IsType<UnauthorizedObjectResult>(result.Result);
    }

    [Fact]
    public async Task Login_UnknownEmail_ShouldReturnUnauthorized()
    {
        var request = new LoginRequestDto
        {
            Email = "unknown@example.com",
            Password = "Password@123"
        };

        var result = await _controller.Login(request);

        Assert.IsType<UnauthorizedObjectResult>(result.Result);
    }

    public void Dispose()
    {
        _context.Dispose();
        _connection.Dispose();
        GC.SuppressFinalize(this);
    }
}
