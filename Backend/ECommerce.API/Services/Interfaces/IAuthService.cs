using ECommerce.API.DTOs;
using ECommerce.API.Services.Common;

namespace ECommerce.API.Services.Interfaces;

public interface IAuthService
{
    Task<ServiceResult<AuthResponseDto>> RegisterAsync(RegisterRequestDto request);
    Task<ServiceResult<AuthResponseDto>> LoginAsync(LoginRequestDto request);
    Task<ServiceResult<UserResponseDto>> GetCurrentUserAsync(int userId);
}
