using System.Security.Claims;
using ECommerce.API.Data;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Tests.TestHelpers;

public abstract class SqliteTestBase : IDisposable
{
    private readonly SqliteConnection _connection;
    protected readonly ECommerceDbContext Context;

    protected SqliteTestBase()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<ECommerceDbContext>()
            .UseSqlite(_connection)
            .Options;

        Context = new ECommerceDbContext(options);
        Context.Database.EnsureCreated();
    }

    protected static void SetUser(ControllerBase controller, int? userId, string role = "Customer")
    {
        var claims = new List<Claim>();
        if (userId.HasValue)
        {
            claims.Add(new Claim(ClaimTypes.NameIdentifier, userId.Value.ToString()));
            claims.Add(new Claim(ClaimTypes.Role, role));
        }

        var identity = userId.HasValue
            ? new ClaimsIdentity(claims, "TestAuth")
            : new ClaimsIdentity();

        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(identity)
            }
        };
    }

    protected async Task<Role> EnsureRoleAsync(string roleName)
    {
        var existing = await Context.Roles.FirstOrDefaultAsync(r => r.RoleName == roleName);
        if (existing != null)
            return existing;

        var role = new Role { RoleName = roleName };
        Context.Roles.Add(role);
        await Context.SaveChangesAsync();
        return role;
    }

    protected async Task<User> SeedUserAsync(
        string email = "customer@example.com",
        string fullName = "Test Customer",
        string roleName = "Customer")
    {
        var role = await EnsureRoleAsync(roleName);
        var user = new User
        {
            FullName = fullName,
            Email = email,
            RoleId = role.RoleId,
            CreatedAt = DateTime.UtcNow
        };
        var hasher = new PasswordHasher<User>();
        user.PasswordHash = hasher.HashPassword(user, "Password@123");

        Context.Users.Add(user);
        await Context.SaveChangesAsync();
        return user;
    }

    protected async Task<Category> SeedCategoryAsync(string name = "Electronics")
    {
        var existing = await Context.Categories.FirstOrDefaultAsync(c => c.CategoryName == name);
        if (existing != null)
            return existing;

        var category = new Category { CategoryName = name };
        Context.Categories.Add(category);
        await Context.SaveChangesAsync();
        return category;
    }

    protected async Task<Product> SeedProductAsync(
        string name = "Wireless Mouse",
        decimal price = 500m,
        int? stockQuantity = 10,
        string categoryName = "Electronics")
    {
        var category = await SeedCategoryAsync(categoryName);

        var product = new Product
        {
            ProductName = name,
            Description = $"{name} description",
            Price = price,
            CategoryId = category.CategoryId,
            CreatedAt = DateTime.UtcNow
        };

        Context.Products.Add(product);
        await Context.SaveChangesAsync();

        if (stockQuantity.HasValue)
        {
            Context.Inventories.Add(new Inventory
            {
                ProductId = product.ProductId,
                StockQuantity = stockQuantity.Value,
                LastUpdated = DateTime.UtcNow
            });
            await Context.SaveChangesAsync();
        }

        return product;
    }

    public virtual void Dispose()
    {
        Context.Dispose();
        _connection.Dispose();
        GC.SuppressFinalize(this);
    }
}
