using ECommerce.API.Models;

namespace ECommerce.API.Repositories.Interfaces;

public interface IUserRepository
{
    Task<User?> GetByEmailWithRoleAsync(string email);
    Task<User?> GetByIdWithRoleAsync(int userId);
    Task<bool> EmailExistsAsync(string email);
    Task<Role?> GetRoleByNameAsync(string roleName);
    Task<User> AddAsync(User user);
}
