using ECommerce.API.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.API.Data;

public static class DevelopmentDataSeeder
{
    public static async Task SeedDevelopmentUsersAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var configuration = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var context = scope.ServiceProvider.GetRequiredService<ECommerceDbContext>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();

        await EnsureRoleAsync(context, "Admin");
        await EnsureRoleAsync(context, "Customer");

        await SeedUserFromConfigAsync(
            context,
            passwordHasher,
            configuration["Seed:AdminEmail"],
            configuration["Seed:AdminPassword"],
            configuration["Seed:AdminFullName"] ?? "Store Administrator",
            "Admin");

        await SeedUserFromConfigAsync(
            context,
            passwordHasher,
            configuration["Seed:CustomerEmail"],
            configuration["Seed:CustomerPassword"],
            configuration["Seed:CustomerFullName"] ?? "Demo Customer",
            "Customer");
    }

    private static async Task EnsureRoleAsync(ECommerceDbContext context, string roleName)
    {
        if (!await context.Roles.AnyAsync(r => r.RoleName == roleName))
        {
            context.Roles.Add(new Role { RoleName = roleName });
            await context.SaveChangesAsync();
        }
    }

    private static async Task SeedUserFromConfigAsync(
        ECommerceDbContext context,
        IPasswordHasher<User> passwordHasher,
        string? email,
        string? password,
        string fullName,
        string roleName)
    {
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
            return;

        var normalizedEmail = email.Trim().ToLowerInvariant();
        if (await context.Users.AnyAsync(u => u.Email == normalizedEmail))
            return;

        var role = await context.Roles.FirstOrDefaultAsync(r => r.RoleName == roleName);
        if (role == null)
            return;

        var user = new User
        {
            FullName = fullName.Trim(),
            Email = normalizedEmail,
            RoleId = role.RoleId,
            AccountStatus = "Active",
            CreatedAt = DateTime.UtcNow
        };

        user.PasswordHash = passwordHasher.HashPassword(user, password);
        context.Users.Add(user);
        await context.SaveChangesAsync();
    }
}
