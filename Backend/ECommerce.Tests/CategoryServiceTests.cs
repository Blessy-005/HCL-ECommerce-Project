using ECommerce.API.DTOs.Categories;
using ECommerce.API.Models;
using ECommerce.API.Repositories.Interfaces;
using ECommerce.API.Services;
using ECommerce.API.Services.Common;
using Moq;

namespace ECommerce.Tests;

public class CategoryServiceTests
{
    private readonly Mock<ICategoryRepository> _repositoryMock;
    private readonly CategoryService _service;

    public CategoryServiceTests()
    {
        _repositoryMock = new Mock<ICategoryRepository>();
        _service = new CategoryService(_repositoryMock.Object);
    }

    [Fact]
    public async Task CreateAsync_ValidCategory_ShouldReturnCreated()
    {
        var request = new CreateCategoryDto
        {
            CategoryName = "  Electronics  ",
            Description = " Gadgets ",
            IsActive = true
        };

        _repositoryMock.Setup(r => r.ExistsByNameAsync("Electronics", null))
            .ReturnsAsync(false);

        _repositoryMock.Setup(r => r.AddAsync(It.IsAny<Category>()))
            .ReturnsAsync((Category c) =>
            {
                c.CategoryId = 10;
                return c;
            });

        var result = await _service.CreateAsync(request);

        Assert.Equal(ServiceStatus.Created, result.Status);
        Assert.NotNull(result.Data);
        Assert.Equal(10, result.Data.CategoryId);
        Assert.Equal("Electronics", result.Data.CategoryName);
        Assert.Equal("Gadgets", result.Data.Description);
        Assert.True(result.Data.IsActive);
        _repositoryMock.Verify(r => r.AddAsync(It.Is<Category>(c => c.CategoryName == "Electronics")), Times.Once);
    }

    [Fact]
    public async Task GetAllAsync_ShouldReturnAllMappedCategories()
    {
        _repositoryMock.Setup(r => r.GetAllAsync())
            .ReturnsAsync(new List<Category>
            {
                new() { CategoryId = 1, CategoryName = "Books", IsActive = true },
                new() { CategoryId = 2, CategoryName = "Electronics", IsActive = false }
            });

        var result = (await _service.GetAllAsync()).ToList();

        Assert.Equal(2, result.Count);
        Assert.Equal("Books", result[0].CategoryName);
        Assert.False(result[1].IsActive);
    }

    [Fact]
    public async Task GetByIdAsync_ValidId_ShouldReturnOkWithCategory()
    {
        _repositoryMock.Setup(r => r.GetByIdAsync(1))
            .ReturnsAsync(new Category
            {
                CategoryId = 1,
                CategoryName = "Electronics",
                Description = "Devices",
                IsActive = true
            });

        var result = await _service.GetByIdAsync(1);

        Assert.Equal(ServiceStatus.Ok, result.Status);
        Assert.Equal("Electronics", result.Data!.CategoryName);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public async Task GetByIdAsync_InvalidId_ShouldReturnBadRequest(int id)
    {
        var result = await _service.GetByIdAsync(id);

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
        _repositoryMock.Verify(r => r.GetByIdAsync(It.IsAny<int>()), Times.Never);
    }

    [Fact]
    public async Task GetByIdAsync_NonExistentId_ShouldReturnNotFound()
    {
        _repositoryMock.Setup(r => r.GetByIdAsync(999)).ReturnsAsync((Category?)null);

        var result = await _service.GetByIdAsync(999);

        Assert.Equal(ServiceStatus.NotFound, result.Status);
        Assert.Null(result.Data);
    }

    [Fact]
    public async Task UpdateAsync_ValidRequest_ShouldUpdateAndReturnNoContent()
    {
        var existing = new Category
        {
            CategoryId = 3,
            CategoryName = "Old Name",
            Description = "Old Desc",
            IsActive = true
        };

        _repositoryMock.Setup(r => r.GetByIdAsync(3)).ReturnsAsync(existing);
        _repositoryMock.Setup(r => r.ExistsByNameAsync("New Name", 3)).ReturnsAsync(false);
        _repositoryMock.Setup(r => r.UpdateAsync(existing)).Returns(Task.CompletedTask);

        var result = await _service.UpdateAsync(3, new UpdateCategoryDto
        {
            CategoryName = " New Name ",
            Description = " New Desc ",
            IsActive = false
        });

        Assert.Equal(ServiceStatus.NoContent, result.Status);
        Assert.Equal("New Name", existing.CategoryName);
        Assert.False(existing.IsActive);
        _repositoryMock.Verify(r => r.UpdateAsync(existing), Times.Once);
    }

    [Fact]
    public async Task UpdateAsync_NonExistentCategory_ShouldReturnNotFound()
    {
        _repositoryMock.Setup(r => r.GetByIdAsync(99)).ReturnsAsync((Category?)null);

        var result = await _service.UpdateAsync(99, new UpdateCategoryDto { CategoryName = "Books" });

        Assert.Equal(ServiceStatus.NotFound, result.Status);
    }

    [Fact]
    public async Task DeleteAsync_ValidUnusedCategory_ShouldReturnNoContent()
    {
        var existing = new Category { CategoryId = 4, CategoryName = "Temp" };
        _repositoryMock.Setup(r => r.GetByIdAsync(4)).ReturnsAsync(existing);
        _repositoryMock.Setup(r => r.HasProductsAsync(4)).ReturnsAsync(false);
        _repositoryMock.Setup(r => r.DeleteAsync(existing)).Returns(Task.CompletedTask);

        var result = await _service.DeleteAsync(4);

        Assert.Equal(ServiceStatus.NoContent, result.Status);
        _repositoryMock.Verify(r => r.DeleteAsync(existing), Times.Once);
    }

    [Fact]
    public async Task DeleteAsync_CategoryWithProducts_ShouldReturnConflict()
    {
        var existing = new Category { CategoryId = 4, CategoryName = "Electronics" };
        _repositoryMock.Setup(r => r.GetByIdAsync(4)).ReturnsAsync(existing);
        _repositoryMock.Setup(r => r.HasProductsAsync(4)).ReturnsAsync(true);

        var result = await _service.DeleteAsync(4);

        Assert.Equal(ServiceStatus.Conflict, result.Status);
        _repositoryMock.Verify(r => r.DeleteAsync(It.IsAny<Category>()), Times.Never);
    }

    [Fact]
    public async Task CreateAsync_DuplicateCategoryName_ShouldReturnConflict()
    {
        _repositoryMock.Setup(r => r.ExistsByNameAsync("Electronics", null)).ReturnsAsync(true);

        var result = await _service.CreateAsync(new CreateCategoryDto { CategoryName = "Electronics" });

        Assert.Equal(ServiceStatus.Conflict, result.Status);
        _repositoryMock.Verify(r => r.AddAsync(It.IsAny<Category>()), Times.Never);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("A")]
    public async Task CreateAsync_InvalidCategoryName_ShouldReturnBadRequest(string name)
    {
        var result = await _service.CreateAsync(new CreateCategoryDto { CategoryName = name });

        Assert.Equal(ServiceStatus.BadRequest, result.Status);
        _repositoryMock.Verify(r => r.AddAsync(It.IsAny<Category>()), Times.Never);
    }

    [Fact]
    public async Task GetAllAsync_WhenRepositoryThrows_ShouldPropagateException()
    {
        _repositoryMock.Setup(r => r.GetAllAsync())
            .ThrowsAsync(new InvalidOperationException("Database unavailable"));

        await Assert.ThrowsAsync<InvalidOperationException>(() => _service.GetAllAsync());
    }
}
