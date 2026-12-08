using ECommerce.API.Controllers;
using ECommerce.API.DTOs.Inventory;
using ECommerce.Tests.TestHelpers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Tests;

public class InventoryControllerTests : SqliteTestBase
{
    private readonly InventoryController _controller;

    public InventoryControllerTests()
    {
        _controller = new InventoryController(Context);
    }

    [Fact]
    public async Task GetInventory_ShouldReturnAllOrderedByProductName()
    {
        await SeedProductAsync("Zebra Stand", 1000m, stockQuantity: 4);
        await SeedProductAsync("Alpha Mouse", 500m, stockQuantity: 15);

        var result = await _controller.GetInventory();

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var items = Assert.IsType<IEnumerable<InventoryResponseDto>>(okResult.Value, exactMatch: false).ToList();

        Assert.Equal(2, items.Count);
        Assert.Equal("Alpha Mouse", items[0].ProductName);
        Assert.Equal(15, items[0].StockQuantity);
        Assert.Equal("Zebra Stand", items[1].ProductName);
        Assert.Equal(4, items[1].StockQuantity);
    }

    [Fact]
    public async Task GetInventoryByProductId_Existing_ShouldReturnInventory()
    {
        var product = await SeedProductAsync("Mechanical Keyboard", 3500m, stockQuantity: 12);

        var result = await _controller.GetInventoryByProductId(product.ProductId);

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<InventoryResponseDto>(okResult.Value);
        Assert.Equal(product.ProductId, dto.ProductId);
        Assert.Equal("Mechanical Keyboard", dto.ProductName);
        Assert.Equal(12, dto.StockQuantity);
    }

    [Fact]
    public async Task GetInventoryByProductId_Missing_ShouldReturnNotFound()
    {
        var result = await _controller.GetInventoryByProductId(999);

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.Equal("Inventory record not found.", notFound.Value);
    }

    [Fact]
    public async Task CreateInventory_ValidRequest_ShouldCreateAndReturnCreatedAtAction()
    {
        var product = await SeedProductAsync("Desk Lamp", 1200m, stockQuantity: null);

        var result = await _controller.CreateInventory(new CreateInventoryDto
        {
            ProductId = product.ProductId,
            StockQuantity = 25
        });

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        var dto = Assert.IsType<InventoryResponseDto>(created.Value);

        Assert.Equal(product.ProductId, dto.ProductId);
        Assert.Equal("Desk Lamp", dto.ProductName);
        Assert.Equal(25, dto.StockQuantity);
        Assert.Equal(1, await Context.Inventories.CountAsync());
    }

    [Fact]
    public async Task CreateInventory_NonExistentProduct_ShouldReturnNotFound()
    {
        var result = await _controller.CreateInventory(new CreateInventoryDto
        {
            ProductId = 999,
            StockQuantity = 10
        });

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.Equal("Product not found.", notFound.Value);
    }

    [Fact]
    public async Task CreateInventory_AlreadyExists_ShouldReturnConflict()
    {
        var product = await SeedProductAsync("Webcam", 2000m, stockQuantity: 8);

        var result = await _controller.CreateInventory(new CreateInventoryDto
        {
            ProductId = product.ProductId,
            StockQuantity = 20
        });

        var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Equal("Inventory already exists for this product.", conflict.Value);
    }

    [Fact]
    public async Task UpdateInventory_Existing_ShouldUpdateQuantity()
    {
        var product = await SeedProductAsync("Router", 2500m, stockQuantity: 5);

        var result = await _controller.UpdateInventory(product.ProductId, new UpdateInventoryDto
        {
            StockQuantity = 40
        });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<InventoryResponseDto>(okResult.Value);

        Assert.Equal(40, dto.StockQuantity);

        var saved = await Context.Inventories.SingleAsync(i => i.ProductId == product.ProductId);
        Assert.Equal(40, saved.StockQuantity);
    }

    [Fact]
    public async Task UpdateInventory_Missing_ShouldReturnNotFound()
    {
        var result = await _controller.UpdateInventory(999, new UpdateInventoryDto
        {
            StockQuantity = 10
        });

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.Equal("Inventory record not found.", notFound.Value);
    }
}
