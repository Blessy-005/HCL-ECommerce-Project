using ECommerce.API.DTOs;
using ECommerce.API.Models;
using ECommerce.API.Repositories.Interfaces;
using ECommerce.API.Services;
using ECommerce.API.Services.Common;
using ECommerce.API.Services.Interfaces;
using Microsoft.AspNetCore.Identity;
using Moq;

namespace ECommerce.Tests;

public class AuthServiceTests
{
    private readonly Mock<IUserRepository> _userRepoMock;
    private readonly Mock<IJwtService> _jwtServiceMock;
    private readonly PasswordHasher<User> _passwordHasher;
    private readonly AuthService _service;

    public AuthServiceTests()
    {
        _userRepoMock = new Mock<IUserRepository>();
        _jwtServiceMock = new Mock<IJwtService>();
        _passwordHasher = new PasswordHasher<User>();
        _service = new AuthService(_userRepoMock.Object, _jwtServiceMock.Object, _passwordHasher);
    }

    [Fact]
    public async Task RegisterAsync_ValidCustomer_ShouldHashPasswordAssignCustomerAndReturnToken()
    {
        var request = new RegisterRequestDto
        {
            FullName = "  Alice Customer  ",
            Email = "ALICE@EXAMPLE.COM",
            Password = "Password@123"
        };

        _userRepoMock.Setup(r => r.EmailExistsAsync("alice@example.com")).ReturnsAsync(false);
        _userRepoMock.Setup(r => r.GetRoleByNameAsync("Customer"))
            .ReturnsAsync(new Role { RoleId = 2, RoleName = "Customer" });

        User? storedUser = null;
        _userRepoMock.Setup(r => r.AddAsync(It.IsAny<User>()))
            .ReturnsAsync((User u) =>
            {
                u.UserId = 10;
                storedUser = u;
                return u;
            });

        _jwtServiceMock.Setup(j => j.GenerateToken(It.IsAny<User>(), "Customer"))
            .Returns("mock-jwt-token");

        var result = await _service.RegisterAsync(request);

        Assert.Equal(ServiceStatus.Ok, result.Status);
        Assert.NotNull(result.Data);
        Assert.Equal(10, result.Data.UserId);
        Assert.Equal("alice@example.com", result.Data.Email);
        Assert.Equal("Customer", result.Data.Role);
        Assert.Equal("Active", result.Data.AccountStatus);
        Assert.Equal("mock-jwt-token", result.Data.Token);

        Assert.NotNull(storedUser);
        Assert.NotEqual("Password@123", storedUser!.PasswordHash);
        Assert.Equal(
            PasswordVerificationResult.Success,
            _passwordHasher.VerifyHashedPassword(storedUser, storedUser.PasswordHash, "Password@123"));

        // Confirm public registration cannot assign Admin role
        _userRepoMock.Verify(r => r.GetRoleByNameAsync("Customer"), Times.Once);
        _userRepoMock.Verify(r => r.GetRoleByNameAsync("Admin"), Times.Never);
    }

    [Fact]
    public async Task RegisterAsync_DuplicateEmail_ShouldReturnConflict()
    {
        _userRepoMock.Setup(r => r.EmailExistsAsync("dup@example.com")).ReturnsAsync(true);

        var result = await _service.RegisterAsync(new RegisterRequestDto
        {
            FullName = "Dup User",
            Email = "DUP@EXAMPLE.COM",
            Password = "Password@123"
        });

        Assert.Equal(ServiceStatus.Conflict, result.Status);
        _userRepoMock.Verify(r => r.AddAsync(It.IsAny<User>()), Times.Never);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-an-email")]
    [InlineData("user@")]
    public async Task RegisterAsync_InvalidOrMissingEmail_ShouldReturnBadRequest(string email)
    {
        var result = await _service.RegisterAsync(new RegisterRequestDto
        {
            FullName = "Test User",
            Email = email,
            Password = "Password@123"
        });

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
    }

    [Theory]
    [InlineData("")]
    [InlineData("short")]
    [InlineData("alllowercase1")]
    [InlineData("ALLUPPERCASE1")]
    [InlineData("NoDigitsHere")]
    public async Task RegisterAsync_MissingOrWeakPassword_ShouldReturnBadRequest(string password)
    {
        var result = await _service.RegisterAsync(new RegisterRequestDto
        {
            FullName = "Test User",
            Email = "user@example.com",
            Password = password
        });

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
    }

    [Fact]
    public async Task RegisterAsync_WhenRepositoryThrows_ShouldPropagateException()
    {
        _userRepoMock.Setup(r => r.EmailExistsAsync("err@example.com")).ReturnsAsync(false);
        _userRepoMock.Setup(r => r.GetRoleByNameAsync("Customer"))
            .ReturnsAsync(new Role { RoleId = 2, RoleName = "Customer" });
        _userRepoMock.Setup(r => r.AddAsync(It.IsAny<User>()))
            .ThrowsAsync(new InvalidOperationException("DB insert failed"));

        await Assert.ThrowsAsync<InvalidOperationException>(() => _service.RegisterAsync(new RegisterRequestDto
        {
            FullName = "Error User",
            Email = "err@example.com",
            Password = "Password@123"
        }));
    }

    [Fact]
    public async Task LoginAsync_ValidCredentials_ShouldVerifyHashAndReturnToken()
    {
        var user = new User
        {
            UserId = 5,
            FullName = "Store Admin",
            Email = "admin@example.com",
            AccountStatus = "Active",
            Role = new Role { RoleId = 1, RoleName = "Admin" }
        };
        user.PasswordHash = _passwordHasher.HashPassword(user, "Admin@12345");

        _userRepoMock.Setup(r => r.GetByEmailWithRoleAsync("admin@example.com")).ReturnsAsync(user);
        _jwtServiceMock.Setup(j => j.GenerateToken(user, "Admin")).Returns("admin-jwt-token");

        var result = await _service.LoginAsync(new LoginRequestDto
        {
            Email = "ADMIN@EXAMPLE.COM",
            Password = "Admin@12345"
        });

        Assert.Equal(ServiceStatus.Ok, result.Status);
        Assert.Equal("Admin", result.Data!.Role);
        Assert.Equal("admin-jwt-token", result.Data.Token);
    }

    [Fact]
    public async Task LoginAsync_WrongPassword_ShouldReturnUnauthorizedWithoutToken()
    {
        var user = new User
        {
            UserId = 5,
            FullName = "Customer",
            Email = "cust@example.com",
            AccountStatus = "Active",
            Role = new Role { RoleId = 2, RoleName = "Customer" }
        };
        user.PasswordHash = _passwordHasher.HashPassword(user, "Password@123");

        _userRepoMock.Setup(r => r.GetByEmailWithRoleAsync("cust@example.com")).ReturnsAsync(user);

        var result = await _service.LoginAsync(new LoginRequestDto
        {
            Email = "cust@example.com",
            Password = "WrongPassword@1"
        });

        Assert.Equal(ServiceStatus.Unauthorized, result.Status);
        Assert.Null(result.Data);
        _jwtServiceMock.Verify(j => j.GenerateToken(It.IsAny<User>(), It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task LoginAsync_UnknownEmail_ShouldReturnUnauthorized()
    {
        _userRepoMock.Setup(r => r.GetByEmailWithRoleAsync("missing@example.com"))
            .ReturnsAsync((User?)null);

        var result = await _service.LoginAsync(new LoginRequestDto
        {
            Email = "missing@example.com",
            Password = "Password@123"
        });

        Assert.Equal(ServiceStatus.Unauthorized, result.Status);
        _jwtServiceMock.Verify(j => j.GenerateToken(It.IsAny<User>(), It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task LoginAsync_InactiveAccount_ShouldReturnForbiddenWithoutToken()
    {
        var user = new User
        {
            UserId = 8,
            FullName = "Disabled User",
            Email = "disabled@example.com",
            AccountStatus = "Inactive",
            Role = new Role { RoleId = 2, RoleName = "Customer" }
        };
        user.PasswordHash = _passwordHasher.HashPassword(user, "Password@123");

        _userRepoMock.Setup(r => r.GetByEmailWithRoleAsync("disabled@example.com")).ReturnsAsync(user);

        var result = await _service.LoginAsync(new LoginRequestDto
        {
            Email = "disabled@example.com",
            Password = "Password@123"
        });

        Assert.Equal(ServiceStatus.Forbidden, result.Status);
        Assert.Null(result.Data);
        _jwtServiceMock.Verify(j => j.GenerateToken(It.IsAny<User>(), It.IsAny<string>()), Times.Never);
    }

    [Theory]
    [InlineData("", "Password@123")]
    [InlineData("user@example.com", "")]
    public async Task LoginAsync_MissingEmailOrPassword_ShouldReturnBadRequest(string email, string password)
    {
        var result = await _service.LoginAsync(new LoginRequestDto
        {
            Email = email,
            Password = password
        });

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
    }

    [Fact]
    public async Task GetCurrentUserAsync_ShouldReturnSafeUserResponseWithoutPasswordHash()
    {
        var user = new User
        {
            UserId = 12,
            FullName = "Safe User",
            Email = "safe@example.com",
            PasswordHash = "super-secret-hash",
            AccountStatus = "Active",
            CreatedAt = DateTime.UtcNow,
            Role = new Role { RoleId = 2, RoleName = "Customer" }
        };

        _userRepoMock.Setup(r => r.GetByIdWithRoleAsync(12)).ReturnsAsync(user);

        var result = await _service.GetCurrentUserAsync(12);

        Assert.Equal(ServiceStatus.Ok, result.Status);
        Assert.NotNull(result.Data);
        Assert.Equal("safe@example.com", result.Data.Email);
        Assert.Null(typeof(UserResponseDto).GetProperty("PasswordHash"));
        Assert.Null(typeof(AuthResponseDto).GetProperty("PasswordHash"));
    }
}
