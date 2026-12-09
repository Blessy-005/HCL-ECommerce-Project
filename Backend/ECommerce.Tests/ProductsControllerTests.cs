using ECommerce.API.Controllers;
using ECommerce.API.Data;
using ECommerce.API.DTOs.Products;
using ECommerce.API.Models;
using ECommerce.API.Repositories;
using ECommerce.API.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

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

        var productRepository = new ProductRepository(_context);
        var categoryRepository = new CategoryRepository(_context);
        var productService = new ProductService(productRepository, categoryRepository);
        _controller = new ProductsController(productService);
    }

    private async Task<Category> AddCategoryAsync()
    {
        var category = new Category
        {
            CategoryName = "Electronics",
            IsActive = true
        };

        _context.Categories.Add(category);
        await _context.SaveChangesAsync();

        return category;
    }

    private static CreateProductDto ValidCreateRequest(int categoryId)
    {
        return new CreateProductDto
        {
            ProductName = "Wireless Mouse",
            Description = "Wireless computer mouse",
            Price = 599,
            CategoryId = categoryId,
            IsActive = true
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
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        var result = await _controller.GetProducts();

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var paged = Assert.IsType<PagedProductResponseDto>(okResult.Value);
        var products = paged.Items.ToList();

        Assert.Single(products);
        Assert.Equal(1, paged.TotalCount);
        Assert.Equal(1, paged.TotalPages);
        Assert.Equal(1, paged.CurrentPage);
        Assert.False(paged.HasPreviousPage);
        Assert.False(paged.HasNextPage);
        Assert.Equal("Wireless Mouse", products[0].ProductName);
        Assert.Equal("Electronics", products[0].CategoryName);
        Assert.Equal("Electronics", products[0].Category?.CategoryName);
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
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        _context.Products.Add(product);
        await _context.SaveChangesAsync();

        var result = await _controller.GetProduct(product.ProductId);

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<ProductResponseDto>(okResult.Value);
        Assert.Equal("Wireless Mouse", dto.ProductName);
        Assert.Equal("Electronics", dto.CategoryName);
    }

    [Fact]
    public async Task GetProduct_InvalidId_ShouldReturnNotFound()
    {
        var result = await _controller.GetProduct(999);

        Assert.IsType<NotFoundObjectResult>(result.Result);
    }

    [Fact]
    public async Task CreateProduct_ValidRequest_ShouldCreateProduct()
    {
        var category = await AddCategoryAsync();
        var request = ValidCreateRequest(category.CategoryId);

        var result = await _controller.CreateProduct(request);

        var createdResult = Assert.IsType<CreatedAtActionResult>(result.Result);
        var createdProduct = Assert.IsType<ProductResponseDto>(createdResult.Value);

        Assert.Equal("Wireless Mouse", createdProduct.ProductName);
        Assert.Equal("Electronics", createdProduct.CategoryName);
        Assert.Equal(599, createdProduct.Price);
        Assert.Equal(1, await _context.Products.CountAsync());
    }

    [Fact]
    public async Task CreateProduct_InvalidCategory_ShouldReturnBadRequest()
    {
        var request = ValidCreateRequest(999);

        var result = await _controller.CreateProduct(request);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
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
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        _context.Products.Add(product);
        await _context.SaveChangesAsync();

        var request = new UpdateProductDto
        {
            ProductName = "Updated Mouse",
            Description = "Updated description",
            Price = 799,
            CategoryId = category.CategoryId,
            IsActive = false
        };

        var result = await _controller.UpdateProduct(product.ProductId, request);

        Assert.IsType<NoContentResult>(result);

        var savedProduct = await _context.Products.FindAsync(product.ProductId);
        Assert.Equal("Updated Mouse", savedProduct!.ProductName);
        Assert.Equal(799, savedProduct.Price);
        Assert.False(savedProduct.IsActive);
    }

    [Fact]
    public async Task UpdateProduct_InvalidId_ShouldReturnNotFound()
    {
        var category = await AddCategoryAsync();

        var request = new UpdateProductDto
        {
            ProductName = "Wireless Mouse",
            Price = 599,
            CategoryId = category.CategoryId
        };

        var result = await _controller.UpdateProduct(999, request);

        Assert.IsType<NotFoundObjectResult>(result);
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

        var request = new UpdateProductDto
        {
            ProductName = "Wireless Mouse",
            Price = 599,
            CategoryId = 999
        };

        var result = await _controller.UpdateProduct(product.ProductId, request);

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

        Assert.IsType<NotFoundObjectResult>(result);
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
