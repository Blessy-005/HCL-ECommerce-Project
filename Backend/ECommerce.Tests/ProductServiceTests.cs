using ECommerce.API.DTOs.Products;
using ECommerce.API.Models;
using ECommerce.API.Repositories.Interfaces;
using ECommerce.API.Services;
using ECommerce.API.Services.Common;
using Moq;

namespace ECommerce.Tests;

public class ProductServiceTests
{
    private readonly Mock<IProductRepository> _productRepoMock;
    private readonly Mock<ICategoryRepository> _categoryRepoMock;
    private readonly ProductService _service;

    public ProductServiceTests()
    {
        _productRepoMock = new Mock<IProductRepository>();
        _categoryRepoMock = new Mock<ICategoryRepository>();
        _service = new ProductService(_productRepoMock.Object, _categoryRepoMock.Object);
    }

    [Fact]
    public async Task CreateAsync_ValidProduct_ShouldReturnCreatedWithCategoryName()
    {
        var request = new CreateProductDto
        {
            ProductName = "  Wireless Mouse  ",
            Description = " Optical mouse ",
            Price = 599m,
            CategoryId = 2,
            IsActive = true
        };

        _categoryRepoMock.Setup(c => c.ExistsAsync(2)).ReturnsAsync(true);
        _productRepoMock.Setup(p => p.AddAsync(It.IsAny<Product>()))
            .ReturnsAsync((Product p) =>
            {
                p.ProductId = 15;
                p.Category = new Category { CategoryId = 2, CategoryName = "Electronics" };
                return p;
            });

        var result = await _service.CreateAsync(request);

        Assert.Equal(ServiceStatus.Created, result.Status);
        Assert.NotNull(result.Data);
        Assert.Equal(15, result.Data.ProductId);
        Assert.Equal("Wireless Mouse", result.Data.ProductName);
        Assert.Equal("Electronics", result.Data.CategoryName);
        Assert.Equal(599m, result.Data.Price);
    }

    [Fact]
    public async Task GetAllAsync_ShouldReturnProductsWithCategoryNames()
    {
        _productRepoMock.Setup(p => p.GetAllWithCategoryAsync())
            .ReturnsAsync(new List<Product>
            {
                new()
                {
                    ProductId = 1,
                    ProductName = "Keyboard",
                    Price = 1499m,
                    CategoryId = 2,
                    IsActive = true,
                    Category = new Category { CategoryId = 2, CategoryName = "Electronics" }
                }
            });

        var result = (await _service.GetAllAsync()).ToList();

        var product = Assert.Single(result);
        Assert.Equal("Keyboard", product.ProductName);
        Assert.Equal("Electronics", product.CategoryName);
    }

    [Fact]
    public async Task GetByIdAsync_ValidId_ShouldReturnOk()
    {
        _productRepoMock.Setup(p => p.GetByIdWithCategoryAsync(5))
            .ReturnsAsync(new Product
            {
                ProductId = 5,
                ProductName = "Monitor",
                Price = 12000m,
                CategoryId = 2,
                IsActive = true,
                Category = new Category { CategoryId = 2, CategoryName = "Electronics" }
            });

        var result = await _service.GetByIdAsync(5);

        Assert.Equal(ServiceStatus.Ok, result.Status);
        Assert.Equal("Monitor", result.Data!.ProductName);
        Assert.Equal("Electronics", result.Data.CategoryName);
    }

    [Fact]
    public async Task GetByIdAsync_NonExistentId_ShouldReturnNotFound()
    {
        _productRepoMock.Setup(p => p.GetByIdWithCategoryAsync(999)).ReturnsAsync((Product?)null);

        var result = await _service.GetByIdAsync(999);

        Assert.Equal(ServiceStatus.NotFound, result.Status);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public async Task GetByIdAsync_InvalidId_ShouldReturnBadRequest(int id)
    {
        var result = await _service.GetByIdAsync(id);

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
    }

    [Fact]
    public async Task UpdateAsync_ValidRequest_ShouldUpdateAndReturnNoContent()
    {
        var existing = new Product
        {
            ProductId = 7,
            ProductName = "Old Mouse",
            Price = 400m,
            CategoryId = 1,
            IsActive = true
        };

        _productRepoMock.Setup(p => p.GetByIdAsync(7)).ReturnsAsync(existing);
        _categoryRepoMock.Setup(c => c.ExistsAsync(2)).ReturnsAsync(true);
        _productRepoMock.Setup(p => p.UpdateAsync(existing)).Returns(Task.CompletedTask);

        var result = await _service.UpdateAsync(7, new UpdateProductDto
        {
            ProductName = " New Mouse ",
            Description = " Updated ",
            Price = 799m,
            CategoryId = 2,
            IsActive = false
        });

        Assert.Equal(ServiceStatus.NoContent, result.Status);
        Assert.Equal("New Mouse", existing.ProductName);
        Assert.Equal(799m, existing.Price);
        Assert.Equal(2, existing.CategoryId);
        Assert.False(existing.IsActive);
        _productRepoMock.Verify(p => p.UpdateAsync(existing), Times.Once);
    }

    [Fact]
    public async Task UpdateAsync_NonExistentProduct_ShouldReturnNotFound()
    {
        _productRepoMock.Setup(p => p.GetByIdAsync(88)).ReturnsAsync((Product?)null);

        var result = await _service.UpdateAsync(88, new UpdateProductDto
        {
            ProductName = "Mouse",
            Price = 500m,
            CategoryId = 1
        });

        Assert.Equal(ServiceStatus.NotFound, result.Status);
    }

    [Fact]
    public async Task DeleteAsync_ValidUnreferencedProduct_ShouldReturnNoContent()
    {
        var existing = new Product { ProductId = 9, ProductName = "Temp" };
        _productRepoMock.Setup(p => p.GetByIdAsync(9)).ReturnsAsync(existing);
        _productRepoMock.Setup(p => p.IsReferencedAsync(9)).ReturnsAsync(false);
        _productRepoMock.Setup(p => p.DeleteAsync(existing)).Returns(Task.CompletedTask);

        var result = await _service.DeleteAsync(9);

        Assert.Equal(ServiceStatus.NoContent, result.Status);
        _productRepoMock.Verify(p => p.DeleteAsync(existing), Times.Once);
    }

    [Fact]
    public async Task DeleteAsync_ReferencedProduct_ShouldReturnConflict()
    {
        var existing = new Product { ProductId = 9, ProductName = "Used Product" };
        _productRepoMock.Setup(p => p.GetByIdAsync(9)).ReturnsAsync(existing);
        _productRepoMock.Setup(p => p.IsReferencedAsync(9)).ReturnsAsync(true);

        var result = await _service.DeleteAsync(9);

        Assert.Equal(ServiceStatus.Conflict, result.Status);
        _productRepoMock.Verify(p => p.DeleteAsync(It.IsAny<Product>()), Times.Never);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-0.01)]
    [InlineData(-500)]
    public async Task CreateAsync_ZeroOrNegativePrice_ShouldReturnBadRequest(decimal invalidPrice)
    {
        var result = await _service.CreateAsync(new CreateProductDto
        {
            ProductName = "Mouse",
            Price = invalidPrice,
            CategoryId = 1
        });

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
        _productRepoMock.Verify(p => p.AddAsync(It.IsAny<Product>()), Times.Never);
    }

    [Fact]
    public async Task CreateAsync_NonExistentCategoryId_ShouldReturnBadRequest()
    {
        _categoryRepoMock.Setup(c => c.ExistsAsync(999)).ReturnsAsync(false);

        var result = await _service.CreateAsync(new CreateProductDto
        {
            ProductName = "Mouse",
            Price = 500m,
            CategoryId = 999
        });

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
        Assert.Equal("Invalid CategoryId.", result.ErrorMessage);
        _productRepoMock.Verify(p => p.AddAsync(It.IsAny<Product>()), Times.Never);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("A")]
    public async Task CreateAsync_InvalidProductName_ShouldReturnBadRequest(string name)
    {
        var result = await _service.CreateAsync(new CreateProductDto
        {
            ProductName = name,
            Price = 100m,
            CategoryId = 1
        });

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
    }

    [Fact]
    public async Task CreateAsync_MissingCategoryId_ShouldReturnBadRequest()
    {
        var result = await _service.CreateAsync(new CreateProductDto
        {
            ProductName = "Mouse",
            Price = 100m,
            CategoryId = 0
        });

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
    }

    [Fact]
    public async Task CreateAsync_WhenRepositoryThrows_ShouldPropagateException()
    {
        _categoryRepoMock.Setup(c => c.ExistsAsync(1)).ReturnsAsync(true);
        _productRepoMock.Setup(p => p.AddAsync(It.IsAny<Product>()))
            .ThrowsAsync(new InvalidOperationException("DB write error"));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _service.CreateAsync(new CreateProductDto
            {
                ProductName = "Mouse",
                Price = 500m,
                CategoryId = 1
            }));
    }

    [Fact]
    public async Task GetPagedAsync_ValidParameters_ShouldNormalizeAndComputePaginationMetadata()
    {
        _productRepoMock
            .Setup(r => r.GetPagedAsync(It.Is<ProductQueryParameters>(q =>
                q.Search == "mouse" &&
                q.CategoryId == 2 &&
                q.SortBy == "price" &&
                q.SortOrder == "desc" &&
                q.PageNumber == 2 &&
                q.PageSize == 2)))
            .ReturnsAsync((new List<Product>
            {
                new()
                {
                    ProductId = 5,
                    ProductName = "Gaming Mouse",
                    Price = 1500m,
                    CategoryId = 2,
                    IsActive = true,
                    Category = new Category { CategoryId = 2, CategoryName = "Electronics" }
                }
            }, 5));

        var result = await _service.GetPagedAsync(new ProductQueryParameters
        {
            Search = "  mouse  ",
            CategoryId = 2,
            SortBy = "PRICE",
            SortOrder = "DESC",
            PageNumber = 2,
            PageSize = 2
        });

        Assert.Equal(ServiceStatus.Ok, result.Status);
        Assert.NotNull(result.Data);
        Assert.Equal(5, result.Data.TotalCount);
        Assert.Equal(3, result.Data.TotalPages);
        Assert.Equal(2, result.Data.CurrentPage);
        Assert.True(result.Data.HasPreviousPage);
        Assert.True(result.Data.HasNextPage);
        Assert.Equal("Gaming Mouse", Assert.Single(result.Data.Items).ProductName);
    }

    [Theory]
    [InlineData(0, 10)]
    [InlineData(-1, 10)]
    [InlineData(1, 0)]
    [InlineData(1, 51)]
    public async Task GetPagedAsync_InvalidPagination_ShouldReturnBadRequestWithoutCallingRepository(
        int pageNumber,
        int pageSize)
    {
        var result = await _service.GetPagedAsync(new ProductQueryParameters
        {
            PageNumber = pageNumber,
            PageSize = pageSize
        });

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
        _productRepoMock.Verify(r => r.GetPagedAsync(It.IsAny<ProductQueryParameters>()), Times.Never);
    }

    [Fact]
    public async Task GetPagedAsync_MinPriceGreaterThanMaxPrice_ShouldReturnBadRequest()
    {
        var result = await _service.GetPagedAsync(new ProductQueryParameters
        {
            MinPrice = 1000m,
            MaxPrice = 500m
        });

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
        Assert.Equal("Minimum price cannot exceed maximum price.", result.ErrorMessage);
        _productRepoMock.Verify(r => r.GetPagedAsync(It.IsAny<ProductQueryParameters>()), Times.Never);
    }

    [Fact]
    public async Task SearchAsync_EmptyKeyword_ShouldReturnAllProducts()
    {
        _productRepoMock.Setup(r => r.GetAllWithCategoryAsync()).ReturnsAsync(new List<Product>
        {
            new() { ProductId = 1, ProductName = "Mouse", Price = 500m, CategoryId = 1, IsActive = true }
        });

        var result = (await _service.SearchAsync("   ")).ToList();

        Assert.Single(result);
        _productRepoMock.Verify(r => r.GetAllWithCategoryAsync(), Times.Once);
        _productRepoMock.Verify(r => r.SearchAsync(It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task SearchAsync_Keyword_ShouldTrimAndSearchRepository()
    {
        _productRepoMock.Setup(r => r.SearchAsync("mouse")).ReturnsAsync(new List<Product>
        {
            new() { ProductId = 2, ProductName = "Wireless Mouse", Price = 599m, CategoryId = 1, IsActive = true }
        });

        var result = (await _service.SearchAsync("  mouse ")).ToList();

        Assert.Single(result);
        Assert.Equal("Wireless Mouse", result[0].ProductName);
        _productRepoMock.Verify(r => r.SearchAsync("mouse"), Times.Once);
    }

    [Fact]
    public async Task FilterAsync_EmptyOrNull_ShouldReturnAllProducts()
    {
        _productRepoMock.Setup(r => r.GetAllWithCategoryAsync()).ReturnsAsync(new List<Product>
        {
            new() { ProductId = 1, ProductName = "Keyboard", Price = 999m, CategoryId = 1, IsActive = true }
        });

        var result = await _service.FilterAsync(new ProductQueryParameters());

        Assert.Equal(ServiceStatus.Ok, result.Status);
        Assert.Single(result.Data!);
        _productRepoMock.Verify(r => r.FilterAsync(It.IsAny<ProductQueryParameters>()), Times.Never);
    }

    [Fact]
    public async Task FilterAsync_ValidAndInvalidFilters_ShouldValidateAndDelegate()
    {
        _productRepoMock
            .Setup(r => r.FilterAsync(It.Is<ProductQueryParameters>(q => q.CategoryId == 1 && q.MinPrice == 100m)))
            .ReturnsAsync(new List<Product>
            {
                new() { ProductId = 3, ProductName = "Headset", Price = 1200m, CategoryId = 1, IsActive = true }
            });

        var okResult = await _service.FilterAsync(new ProductQueryParameters
        {
            CategoryId = 1,
            MinPrice = 100m
        });
        Assert.Equal(ServiceStatus.Ok, okResult.Status);
        Assert.Single(okResult.Data!);

        var badFilterResult = await _service.FilterAsync(new ProductQueryParameters
        {
            MinPrice = -5m
        });
        Assert.Equal(ServiceStatus.BadRequest, badFilterResult.Status);

        var badSortResult = await _service.GetPagedAsync(new ProductQueryParameters
        {
            SortBy = "invalid"
        });
        Assert.Equal(ServiceStatus.BadRequest, badSortResult.Status);
    }
}
