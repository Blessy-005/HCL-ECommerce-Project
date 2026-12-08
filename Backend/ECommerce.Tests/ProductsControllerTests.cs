using ECommerce.API.Controllers;
using ECommerce.API.Data;
using ECommerce.API.DTOs;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace ECommerce.Tests;

public class ProductsControllerTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ECommerceDbContext _context;
    private readonly ProductsController _controller;

    public ProductsControllerTests()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<ECommerceDbContext>()
            .UseSqlite(_connection)
            .Options;

        _context = new ECommerceDbContext(options);
        _context.Database.EnsureCreated();

        _controller = new ProductsController(_context);
    }

    private async Task<Category> AddCategoryAsync()
    {
        var category = new Category
        {
            CategoryName = "Electronics"
        };

        _context.Categories.Add(category);
        await _context.SaveChangesAsync();

        return category;
    }

    private static ProductRequestDto ValidProductRequest(int categoryId)
    {
        return new ProductRequestDto
        {
            ProductName = "Wireless Mouse",
            Description = "Wireless computer mouse",
            Price = 599,
            CategoryId = categoryId
        };
    }

    [Fact]
    public async Task GetProducts_ShouldReturnProductsWithCategories()
    {
        var category = await AddCategoryAsync();

        _context.Products.Add(new Product
        {
            ProductName = "Wireless Mouse",
            Description = "Computer mouse",
            Price = 599,
            CategoryId = category.CategoryId,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        var result = await _controller.GetProducts();

        Assert.NotNull(result.Value);

        var products = result.Value.ToList();

        Assert.Single(products);
        Assert.Equal("Wireless Mouse", products[0].ProductName);
        Assert.Equal("Electronics", products[0].Category.CategoryName);
    }

    [Fact]
    public async Task GetProduct_ExistingId_ShouldReturnProductWithCategory()
    {
        var category = await AddCategoryAsync();

        var product = new Product
        {
            ProductName = "Wireless Mouse",
            Price = 599,
            CategoryId = category.CategoryId,
            CreatedAt = DateTime.UtcNow
        };

        _context.Products.Add(product);
        await _context.SaveChangesAsync();

        var result = await _controller.GetProduct(product.ProductId);

        Assert.NotNull(result.Value);
        Assert.Equal("Wireless Mouse", result.Value.ProductName);
        Assert.Equal("Electronics", result.Value.Category.CategoryName);
    }

    [Fact]
    public async Task GetProduct_InvalidId_ShouldReturnNotFound()
    {
        var result = await _controller.GetProduct(999);

        Assert.IsType<NotFoundResult>(result.Result);
    }

    [Fact]
    public async Task CreateProduct_ValidRequest_ShouldCreateProduct()
    {
        var category = await AddCategoryAsync();

        var request = ValidProductRequest(category.CategoryId);

        var result = await _controller.CreateProduct(request);

        var createdResult = Assert.IsType<CreatedAtActionResult>(
            result.Result);

        var createdProduct = Assert.IsType<Product>(
            createdResult.Value);

        Assert.Equal("Wireless Mouse", createdProduct.ProductName);
        Assert.Equal(599, createdProduct.Price);
        Assert.Equal(1, await _context.Products.CountAsync());
    }

    [Fact]
    public async Task CreateProduct_InvalidCategory_ShouldReturnBadRequest()
    {
        var request = ValidProductRequest(999);

        var result = await _controller.CreateProduct(request);

        var badRequest = Assert.IsType<BadRequestObjectResult>(
            result.Result);

        Assert.Equal("Invalid CategoryId.", badRequest.Value);
        Assert.Empty(await _context.Products.ToListAsync());
    }

    [Fact]
    public async Task UpdateProduct_ValidRequest_ShouldUpdateProduct()
    {
        var category = await AddCategoryAsync();

        var product = new Product
        {
            ProductName = "Old Mouse",
            Price = 400,
            CategoryId = category.CategoryId,
            CreatedAt = DateTime.UtcNow
        };

        _context.Products.Add(product);
        await _context.SaveChangesAsync();

        var request = new ProductRequestDto
        {
            ProductName = "Updated Mouse",
            Description = "Updated description",
            Price = 799,
            CategoryId = category.CategoryId
        };

        var result = await _controller.UpdateProduct(
            product.ProductId, request);

        Assert.IsType<NoContentResult>(result);

        var savedProduct = await _context.Products
            .FindAsync(product.ProductId);

        Assert.Equal("Updated Mouse", savedProduct!.ProductName);
        Assert.Equal(799, savedProduct.Price);
    }

    [Fact]
    public async Task UpdateProduct_InvalidId_ShouldReturnNotFound()
    {
        var category = await AddCategoryAsync();

        var request = ValidProductRequest(category.CategoryId);

        var result = await _controller.UpdateProduct(999, request);

        Assert.IsType<NotFoundResult>(result);
    }

    [Fact]
    public async Task UpdateProduct_InvalidCategory_ShouldReturnBadRequest()
    {
        var category = await AddCategoryAsync();

        var product = new Product
        {
            ProductName = "Wireless Mouse",
            Price = 599,
            CategoryId = category.CategoryId,
            CreatedAt = DateTime.UtcNow
        };

        _context.Products.Add(product);
        await _context.SaveChangesAsync();

        var request = ValidProductRequest(999);

        var result = await _controller.UpdateProduct(
            product.ProductId, request);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);

        Assert.Equal("Invalid CategoryId.", badRequest.Value);
    }

    [Fact]
    public async Task DeleteProduct_ExistingId_ShouldReturnNoContent()
    {
        var category = await AddCategoryAsync();

        var product = new Product
        {
            ProductName = "Wireless Mouse",
            Price = 599,
            CategoryId = category.CategoryId,
            CreatedAt = DateTime.UtcNow
        };

        _context.Products.Add(product);
        await _context.SaveChangesAsync();

        var result = await _controller.DeleteProduct(product.ProductId);

        Assert.IsType<NoContentResult>(result);
        Assert.Empty(await _context.Products.ToListAsync());
    }

    [Fact]
    public async Task DeleteProduct_InvalidId_ShouldReturnNotFound()
    {
        var result = await _controller.DeleteProduct(999);

        Assert.IsType<NotFoundResult>(result);
    }

    [Fact]
    public async Task DeleteProduct_ReferencedByInventory_ShouldReturnConflict()
    {
        var category = await AddCategoryAsync();
        var product = new Product
        {
            ProductName = "Referenced Mouse",
            Price = 599,
            CategoryId = category.CategoryId,
            CreatedAt = DateTime.UtcNow
        };
        _context.Products.Add(product);
        await _context.SaveChangesAsync();

        _context.Inventories.Add(new Inventory
        {
            ProductId = product.ProductId,
            StockQuantity = 5,
            LastUpdated = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        var result = await _controller.DeleteProduct(product.ProductId);

        Assert.IsType<ConflictObjectResult>(result);
    }

    public void Dispose()
    {
        _context.Dispose();
        _connection.Dispose();
        GC.SuppressFinalize(this);
    }
}
