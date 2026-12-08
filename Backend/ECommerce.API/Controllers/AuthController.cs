using System.Security.Claims;
using ECommerce.API.DTOs;
using ECommerce.API.Services.Common;
using ECommerce.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponseDto>> Register(RegisterRequestDto request)
    {
        var result = await _authService.RegisterAsync(request);
        return result.Status switch
        {
            ServiceStatus.Ok => Ok(result.Data),
            ServiceStatus.BadRequest => BadRequest(result.ErrorMessage),
            ServiceStatus.Conflict => Conflict(result.ErrorMessage),
            _ => StatusCode(500, result.ErrorMessage)
        };
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponseDto>> Login(LoginRequestDto request)
    {
        var result = await _authService.LoginAsync(request);
        return result.Status switch
        {
            ServiceStatus.Ok => Ok(result.Data),
            ServiceStatus.BadRequest => BadRequest(result.ErrorMessage),
            ServiceStatus.Unauthorized => Unauthorized(result.ErrorMessage),
            ServiceStatus.Forbidden => StatusCode(StatusCodes.Status403Forbidden, result.ErrorMessage),
            _ => StatusCode(500, result.ErrorMessage)
        };
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<UserResponseDto>> GetCurrentUser()
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var result = await _authService.GetCurrentUserAsync(userId);
        return result.Status switch
        {
            ServiceStatus.Ok => Ok(result.Data),
            ServiceStatus.Unauthorized => Unauthorized(result.ErrorMessage),
            ServiceStatus.NotFound => NotFound(result.ErrorMessage),
            _ => StatusCode(500, result.ErrorMessage)
        };
    }
}
