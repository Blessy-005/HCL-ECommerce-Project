using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using ECommerce.API.DTOs;
using ECommerce.API.Models;
using ECommerce.API.Repositories.Interfaces;
using ECommerce.API.Services.Common;
using ECommerce.API.Services.Interfaces;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace ECommerce.API.Services;

public partial class AuthService : IAuthService
{
    private readonly IUserRepository _userRepository;
    private readonly IJwtService _jwtService;
    private readonly IPasswordHasher<User> _passwordHasher;
    private readonly ILogger<AuthService> _logger;

    [GeneratedRegex(@"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,100}$")]
    private static partial Regex PasswordComplexityRegex();

    public AuthService(
        IUserRepository userRepository,
        IJwtService jwtService,
        IPasswordHasher<User> passwordHasher,
        ILogger<AuthService>? logger = null)
    {
        _userRepository = userRepository;
        _jwtService = jwtService;
        _passwordHasher = passwordHasher;
        _logger = logger ?? NullLogger<AuthService>.Instance;
    }

    private static bool IsValidEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email))
            return false;

        var trimmed = email.Trim();
        return trimmed.Length <= 150 && new EmailAddressAttribute().IsValid(trimmed);
    }

    public async Task<ServiceResult<AuthResponseDto>> RegisterAsync(RegisterRequestDto request)
    {
        if (request == null)
            return ServiceResult<AuthResponseDto>.BadRequest("Registration payload is required.");

        if (string.IsNullOrWhiteSpace(request.FullName) ||
            request.FullName.Trim().Length < 2 ||
            request.FullName.Trim().Length > 100)
        {
            return ServiceResult<AuthResponseDto>.BadRequest("Full name must be between 2 and 100 characters.");
        }

        if (!IsValidEmail(request.Email))
            return ServiceResult<AuthResponseDto>.BadRequest("A valid email address is required.");

        if (string.IsNullOrWhiteSpace(request.Password) ||
            !PasswordComplexityRegex().IsMatch(request.Password))
        {
            return ServiceResult<AuthResponseDto>.BadRequest(
                "Password must be 8-100 characters and include uppercase, lowercase, and a number.");
        }

        var email = request.Email.Trim().ToLowerInvariant();
        if (await _userRepository.EmailExistsAsync(email))
        {
            _logger.LogWarning("Registration rejected because email is already registered.");
            return ServiceResult<AuthResponseDto>.Conflict("Email is already registered.");
        }

        // Public registration always assigns Customer role server-side.
        var customerRole = await _userRepository.GetRoleByNameAsync("Customer");
        if (customerRole == null)
        {
            _logger.LogError("Registration failed because Customer role is not configured.");
            return ServiceResult<AuthResponseDto>.InternalError("Customer role is not configured.");
        }

        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = email,
            RoleId = customerRole.RoleId,
            AccountStatus = "Active",
            CreatedAt = DateTime.UtcNow
        };

        user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);

        var savedUser = await _userRepository.AddAsync(user);
        var token = _jwtService.GenerateToken(savedUser, customerRole.RoleName);

        _logger.LogInformation("Registered customer UserId={UserId} Role={Role}.", savedUser.UserId, customerRole.RoleName);

        return ServiceResult<AuthResponseDto>.Ok(new AuthResponseDto
        {
            UserId = savedUser.UserId,
            FullName = savedUser.FullName,
            Email = savedUser.Email,
            Role = customerRole.RoleName,
            AccountStatus = savedUser.AccountStatus,
            Token = token
        });
    }

    public async Task<ServiceResult<AuthResponseDto>> LoginAsync(LoginRequestDto request)
    {
        if (request == null)
            return ServiceResult<AuthResponseDto>.BadRequest("Login payload is required.");

        if (!IsValidEmail(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            return ServiceResult<AuthResponseDto>.BadRequest("Email and password are required.");

        var email = request.Email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByEmailWithRoleAsync(email);

        if (user == null)
        {
            _logger.LogWarning("Failed login attempt: unknown user account.");
            return ServiceResult<AuthResponseDto>.Unauthorized("Invalid email or password.");
        }

        var verificationResult = _passwordHasher.VerifyHashedPassword(
            user, user.PasswordHash, request.Password);

        if (verificationResult == PasswordVerificationResult.Failed)
        {
            _logger.LogWarning("Failed login attempt due to invalid password for UserId={UserId}.", user.UserId);
            return ServiceResult<AuthResponseDto>.Unauthorized("Invalid email or password.");
        }

        if (!string.Equals(user.AccountStatus, "Active", StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogWarning("Blocked login attempt for inactive account UserId={UserId}.", user.UserId);
            return ServiceResult<AuthResponseDto>.Forbidden("Account is inactive. Please contact an administrator.");
        }

        var token = _jwtService.GenerateToken(user, user.Role.RoleName);
        _logger.LogInformation("Successful login for UserId={UserId} Role={Role}.", user.UserId, user.Role.RoleName);

        return ServiceResult<AuthResponseDto>.Ok(new AuthResponseDto
        {
            UserId = user.UserId,
            FullName = user.FullName,
            Email = user.Email,
            Role = user.Role.RoleName,
            AccountStatus = user.AccountStatus,
            Token = token
        });
    }

    public async Task<ServiceResult<UserResponseDto>> GetCurrentUserAsync(int userId)
    {
        if (userId <= 0)
            return ServiceResult<UserResponseDto>.Unauthorized("Invalid user identifier.");

        var user = await _userRepository.GetByIdWithRoleAsync(userId);
        if (user == null)
            return ServiceResult<UserResponseDto>.NotFound("User not found.");

        return ServiceResult<UserResponseDto>.Ok(new UserResponseDto
        {
            UserId = user.UserId,
            FullName = user.FullName,
            Email = user.Email,
            Role = user.Role.RoleName,
            AccountStatus = user.AccountStatus,
            CreatedAt = user.CreatedAt
        });
    }
}
