using ECommerce.API.Controllers;
using ECommerce.API.Data;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace ECommerce.Tests;

public class CategoriesControllerTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ECommerceDbContext _context;
    private readonly CategoriesController _controller;

    public CategoriesControllerTests()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<ECommerceDbContext>()
            .UseSqlite(_connection)
            .Options;

        _context = new ECommerceDbContext(options);
        _context.Database.EnsureCreated();

        _controller = new CategoriesController(_context);
    }

    [Fact]
    public async Task GetCategories_ShouldReturnAllCategories()
    {
        _context.Categories.AddRange(
            new Category { CategoryName = "Electronics" },
            new Category { CategoryName = "Books" }
        );

        await _context.SaveChangesAsync();

        var result = await _controller.GetCategories();

        Assert.NotNull(result.Value);
        Assert.Equal(2, result.Value.Count());
    }

    [Fact]
    public async Task GetCategory_ExistingId_ShouldReturnCategory()
    {
        var category = new Category
        {
            CategoryName = "Electronics"
        };

        _context.Categories.Add(category);
        await _context.SaveChangesAsync();

        var result = await _controller.GetCategory(category.CategoryId);

        Assert.NotNull(result.Value);
        Assert.Equal("Electronics", result.Value.CategoryName);
    }

    [Fact]
    public async Task GetCategory_InvalidId_ShouldReturnNotFound()
    {
        var result = await _controller.GetCategory(999);

        Assert.IsType<NotFoundResult>(result.Result);
    }

    [Fact]
    public async Task CreateCategory_ValidCategory_ShouldCreateCategory()
    {
        var category = new Category
        {
            CategoryName = "Electronics",
            Description = "Electronic products"
        };

        var result = await _controller.CreateCategory(category);

        var createdResult = Assert.IsType<CreatedAtActionResult>(
            result.Result);

        Assert.Equal(category.CategoryId,
            Assert.IsType<Category>(createdResult.Value).CategoryId);

        Assert.Equal(1, await _context.Categories.CountAsync());
    }

    [Fact]
    public async Task UpdateCategory_MatchingId_ShouldReturnNoContent()
    {
        var category = new Category
        {
            CategoryName = "Electronics"
        };

        _context.Categories.Add(category);
        await _context.SaveChangesAsync();

        // Simulate a separate HTTP request with a new entity instance.
        _context.Entry(category).State = EntityState.Detached;

        var updatedCategory = new Category
        {
            CategoryId = category.CategoryId,
            CategoryName = "Updated Electronics",
            Description = "Updated description"
        };

        var result = await _controller.UpdateCategory(
            category.CategoryId,
            updatedCategory);

        Assert.IsType<NoContentResult>(result);

        var savedCategory = await _context.Categories
            .FindAsync(category.CategoryId);

        Assert.Equal("Updated Electronics", savedCategory!.CategoryName);
    }

    [Fact]
    public async Task UpdateCategory_MismatchedId_ShouldReturnBadRequest()
    {
        var category = new Category
        {
            CategoryId = 10,
            CategoryName = "Electronics"
        };

        var result = await _controller.UpdateCategory(20, category);

        Assert.IsType<BadRequestResult>(result);
    }

    [Fact]
    public async Task DeleteCategory_ExistingId_ShouldReturnNoContent()
    {
        var category = new Category
        {
            CategoryName = "Electronics"
        };

        _context.Categories.Add(category);
        await _context.SaveChangesAsync();

        var result = await _controller.DeleteCategory(category.CategoryId);

        Assert.IsType<NoContentResult>(result);
        Assert.Empty(await _context.Categories.ToListAsync());
    }

    [Fact]
    public async Task DeleteCategory_InvalidId_ShouldReturnNotFound()
    {
        var result = await _controller.DeleteCategory(999);

        Assert.IsType<NotFoundResult>(result);
    }

    [Fact]
    public async Task CreateCategory_DuplicateName_ShouldReturnConflict()
    {
        _context.Categories.Add(new Category { CategoryName = "Electronics" });
        await _context.SaveChangesAsync();

        var result = await _controller.CreateCategory(new Category { CategoryName = " electronics " });

        Assert.IsType<ConflictObjectResult>(result.Result);
    }

    [Fact]
    public async Task DeleteCategory_WithAssignedProducts_ShouldReturnConflict()
    {
        var category = new Category { CategoryName = "Books" };
        _context.Categories.Add(category);
        await _context.SaveChangesAsync();

        _context.Products.Add(new Product
        {
            ProductName = "Clean Code",
            Price = 500,
            CategoryId = category.CategoryId,
            CreatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        var result = await _controller.DeleteCategory(category.CategoryId);

        Assert.IsType<ConflictObjectResult>(result);
    }

    public void Dispose()
    {
        _context.Dispose();
        _connection.Dispose();
        GC.SuppressFinalize(this);
    }
}

