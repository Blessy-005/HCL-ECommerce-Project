using ECommerce.API.Controllers;
using ECommerce.API.Data;
using ECommerce.API.DTOs.Categories;
using ECommerce.API.Models;
using ECommerce.API.Repositories;
using ECommerce.API.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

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

        var repository = new CategoryRepository(_context);
        var service = new CategoryService(repository);
        _controller = new CategoriesController(service);
    }

    [Fact]
    public async Task GetCategories_ShouldReturnAllCategories()
    {
        _context.Categories.AddRange(
            new Category { CategoryName = "Electronics", IsActive = true },
            new Category { CategoryName = "Books", IsActive = false }
        );
        await _context.SaveChangesAsync();

        var result = await _controller.GetCategories();

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var categories = Assert.IsType<IEnumerable<CategoryResponseDto>>(okResult.Value, exactMatch: false).ToList();
        Assert.Equal(2, categories.Count);
    }

    [Fact]
    public async Task GetCategory_ExistingId_ShouldReturnCategory()
    {
        var category = new Category { CategoryName = "Electronics", IsActive = true };
        _context.Categories.Add(category);
        await _context.SaveChangesAsync();

        var result = await _controller.GetCategory(category.CategoryId);

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<CategoryResponseDto>(okResult.Value);
        Assert.Equal("Electronics", dto.CategoryName);
        Assert.True(dto.IsActive);
    }

    [Fact]
    public async Task GetCategory_InvalidId_ShouldReturnNotFound()
    {
        var result = await _controller.GetCategory(999);

        Assert.IsType<NotFoundObjectResult>(result.Result);
    }

    [Fact]
    public async Task CreateCategory_ValidCategory_ShouldCreateCategory()
    {
        var request = new CreateCategoryDto
        {
            CategoryName = "Electronics",
            Description = "Electronic products",
            IsActive = true
        };

        var result = await _controller.CreateCategory(request);

        var createdResult = Assert.IsType<CreatedAtActionResult>(result.Result);
        var created = Assert.IsType<CategoryResponseDto>(createdResult.Value);
        Assert.Equal("Electronics", created.CategoryName);
        Assert.True(created.IsActive);
        Assert.Equal(1, await _context.Categories.CountAsync());
    }

    [Fact]
    public async Task UpdateCategory_ValidRequest_ShouldReturnNoContent()
    {
        var category = new Category { CategoryName = "Electronics", IsActive = true };
        _context.Categories.Add(category);
        await _context.SaveChangesAsync();

        var updateDto = new UpdateCategoryDto
        {
            CategoryName = "Updated Electronics",
            Description = "Updated description",
            IsActive = false
        };

        var result = await _controller.UpdateCategory(category.CategoryId, updateDto);

        Assert.IsType<NoContentResult>(result);

        var savedCategory = await _context.Categories.FindAsync(category.CategoryId);
        Assert.Equal("Updated Electronics", savedCategory!.CategoryName);
        Assert.False(savedCategory.IsActive);
    }

    [Fact]
    public async Task UpdateCategory_NonExistentId_ShouldReturnNotFound()
    {
        var updateDto = new UpdateCategoryDto
        {
            CategoryName = "Electronics",
            IsActive = true
        };

        var result = await _controller.UpdateCategory(999, updateDto);

        Assert.IsType<NotFoundObjectResult>(result);
    }

    [Fact]
    public async Task DeleteCategory_ExistingId_ShouldReturnNoContent()
    {
        var category = new Category { CategoryName = "Electronics" };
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

        Assert.IsType<NotFoundObjectResult>(result);
    }

    [Fact]
    public async Task CreateCategory_DuplicateName_ShouldReturnConflict()
    {
        _context.Categories.Add(new Category { CategoryName = "Electronics" });
        await _context.SaveChangesAsync();

        var result = await _controller.CreateCategory(new CreateCategoryDto
        {
            CategoryName = " electronics "
        });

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
