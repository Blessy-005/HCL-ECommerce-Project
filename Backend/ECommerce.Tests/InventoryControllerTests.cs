using ECommerce.API.Controllers;
using ECommerce.API.DTOs.Inventory;
using ECommerce.API.Models;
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

    private async Task<Product> SeedProductWithReorderAsync(
        string name,
        decimal price,
        int stockQuantity,
        int reorderLevel,
        string categoryName = "Electronics")
    {
        var product = await SeedProductAsync(name, price, stockQuantity: null, categoryName: categoryName);
        Context.Inventories.Add(new Inventory
        {
            ProductId = product.ProductId,
            StockQuantity = stockQuantity,
            ReorderLevel = reorderLevel,
            LastUpdated = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc)
        });
        await Context.SaveChangesAsync();
        return product;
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
        Assert.Equal("Normal", items[0].StockStatus);
        Assert.Equal("Electronics", items[0].CategoryName);
        Assert.Equal("Zebra Stand", items[1].ProductName);
        Assert.Equal(4, items[1].StockQuantity);
        Assert.Equal("LowStock", items[1].StockStatus);
    }

    [Fact]
    public async Task GetInventory_EmptyDatabase_ShouldReturnEmptyList()
    {
        var result = await _controller.GetInventory();

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var items = Assert.IsType<IEnumerable<InventoryResponseDto>>(okResult.Value, exactMatch: false).ToList();

        Assert.Empty(items);
    }

    [Fact]
    public async Task GetInventory_WithSearchKeyword_ShouldFilterByProductOrCategory()
    {
        await SeedProductAsync("Wireless Mouse", 599m, stockQuantity: 12, categoryName: "Accessories");
        await SeedProductAsync("Office Desk", 8999m, stockQuantity: 5, categoryName: "Furniture");

        var byProductResult = await _controller.GetInventory("  mouse ");
        var byProductOk = Assert.IsType<OkObjectResult>(byProductResult.Result);
        var productItems = Assert.IsType<IEnumerable<InventoryResponseDto>>(byProductOk.Value, exactMatch: false).ToList();

        Assert.Single(productItems);
        Assert.Equal("Wireless Mouse", productItems[0].ProductName);

        var byCategoryResult = await _controller.GetInventory("furni");
        var byCategoryOk = Assert.IsType<OkObjectResult>(byCategoryResult.Result);
        var categoryItems = Assert.IsType<IEnumerable<InventoryResponseDto>>(byCategoryOk.Value, exactMatch: false).ToList();

        Assert.Single(categoryItems);
        Assert.Equal("Office Desk", categoryItems[0].ProductName);
    }

    [Fact]
    public async Task GetInventoryById_Existing_ShouldReturnInventory()
    {
        var product = await SeedProductWithReorderAsync("USB-C Hub", 1499m, stockQuantity: 8, reorderLevel: 10);
        var existing = await Context.Inventories.SingleAsync(i => i.ProductId == product.ProductId);

        var result = await _controller.GetInventoryById(existing.InventoryId);

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<InventoryResponseDto>(okResult.Value);
        Assert.Equal(existing.InventoryId, dto.InventoryId);
        Assert.Equal(product.ProductId, dto.ProductId);
        Assert.Equal("USB-C Hub", dto.ProductName);
        Assert.Equal("LowStock", dto.StockStatus);
        Assert.True(dto.NeedsReplenishment);
    }

    [Fact]
    public async Task GetInventoryById_MissingOrInvalid_ShouldReturnExpectedError()
    {
        var invalidResult = await _controller.GetInventoryById(0);
        Assert.IsType<BadRequestObjectResult>(invalidResult.Result);

        var missingResult = await _controller.GetInventoryById(999);
        var notFound = Assert.IsType<NotFoundObjectResult>(missingResult.Result);
        Assert.Equal("Inventory record not found.", notFound.Value);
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
            StockQuantity = 25,
            ReorderLevel = 8
        });

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        var dto = Assert.IsType<InventoryResponseDto>(created.Value);

        Assert.Equal(product.ProductId, dto.ProductId);
        Assert.Equal("Desk Lamp", dto.ProductName);
        Assert.Equal(25, dto.StockQuantity);
        Assert.Equal(8, dto.ReorderLevel);
        Assert.Equal("Normal", dto.StockStatus);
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
    public async Task UpdateInventory_Existing_ShouldUpdateQuantityAndOptionalReorderLevel()
    {
        var product = await SeedProductWithReorderAsync("Router", 2500m, stockQuantity: 5, reorderLevel: 4);

        var result = await _controller.UpdateInventory(product.ProductId, new UpdateInventoryDto
        {
            StockQuantity = 40,
            ReorderLevel = 12
        });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<InventoryResponseDto>(okResult.Value);

        Assert.Equal(40, dto.StockQuantity);
        Assert.Equal(12, dto.ReorderLevel);
        Assert.Equal("Normal", dto.StockStatus);

        var saved = await Context.Inventories.SingleAsync(i => i.ProductId == product.ProductId);
        Assert.Equal(40, saved.StockQuantity);
        Assert.Equal(12, saved.ReorderLevel);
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

    [Fact]
    public async Task IncreaseStock_ValidQuantity_ShouldIncrementStockAndUpdateTimestamp()
    {
        var product = await SeedProductWithReorderAsync("Monitor Stand", 1800m, stockQuantity: 3, reorderLevel: 5);
        var initialTimestamp = (await Context.Inventories.SingleAsync(i => i.ProductId == product.ProductId)).LastUpdated;

        var result = await _controller.IncreaseStock(product.ProductId, new AdjustStockDto { Quantity = 7 });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<InventoryResponseDto>(okResult.Value);
        Assert.Equal(10, dto.StockQuantity);
        Assert.Equal("Normal", dto.StockStatus);
        Assert.True(dto.LastUpdated > initialTimestamp);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public async Task IncreaseStock_ZeroOrNegativeQuantity_ShouldReturnBadRequest(int quantity)
    {
        var product = await SeedProductAsync("SSD", 4500m, stockQuantity: 10);

        var result = await _controller.IncreaseStock(product.ProductId, new AdjustStockDto { Quantity = quantity });

        Assert.IsType<BadRequestObjectResult>(result.Result);
        var saved = await Context.Inventories.SingleAsync(i => i.ProductId == product.ProductId);
        Assert.Equal(10, saved.StockQuantity);
    }

    [Fact]
    public async Task IncreaseStock_MissingProductInventory_ShouldReturnNotFound()
    {
        var result = await _controller.IncreaseStock(999, new AdjustStockDto { Quantity = 5 });

        Assert.IsType<NotFoundObjectResult>(result.Result);
    }

    [Fact]
    public async Task DecreaseStock_ValidQuantity_ShouldDecrementStockAndUpdateTimestamp()
    {
        var product = await SeedProductWithReorderAsync("Headset", 2200m, stockQuantity: 12, reorderLevel: 5);
        var initialTimestamp = (await Context.Inventories.SingleAsync(i => i.ProductId == product.ProductId)).LastUpdated;

        var result = await _controller.DecreaseStock(product.ProductId, new AdjustStockDto { Quantity = 8 });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<InventoryResponseDto>(okResult.Value);
        Assert.Equal(4, dto.StockQuantity);
        Assert.Equal("LowStock", dto.StockStatus);
        Assert.True(dto.LastUpdated > initialTimestamp);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-2)]
    public async Task DecreaseStock_ZeroOrNegativeQuantity_ShouldReturnBadRequest(int quantity)
    {
        var product = await SeedProductAsync("Webcam HD", 3200m, stockQuantity: 9);

        var result = await _controller.DecreaseStock(product.ProductId, new AdjustStockDto { Quantity = quantity });

        Assert.IsType<BadRequestObjectResult>(result.Result);
    }

    [Fact]
    public async Task DecreaseStock_BeyondAvailableStock_ShouldRejectWithoutModifyingStock()
    {
        var product = await SeedProductWithReorderAsync("Smart Plug", 999m, stockQuantity: 3, reorderLevel: 5);

        var result = await _controller.DecreaseStock(product.ProductId, new AdjustStockDto { Quantity = 4 });

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("Insufficient stock. Cannot reduce stock below zero.", badRequest.Value);

        var saved = await Context.Inventories.SingleAsync(i => i.ProductId == product.ProductId);
        Assert.Equal(3, saved.StockQuantity);
    }

    [Fact]
    public async Task LowStockOutOfStockAndReplenishment_ShouldRespectReorderBoundaries()
    {
        await SeedProductWithReorderAsync("Normal Item", 500m, stockQuantity: 11, reorderLevel: 10);
        await SeedProductWithReorderAsync("Boundary Low Item", 500m, stockQuantity: 10, reorderLevel: 10);
        await SeedProductWithReorderAsync("Critical Low Item", 500m, stockQuantity: 2, reorderLevel: 10);
        await SeedProductWithReorderAsync("Zero Stock Item", 500m, stockQuantity: 0, reorderLevel: 10);

        var lowStockResult = await _controller.GetLowStock();
        var lowStockOk = Assert.IsType<OkObjectResult>(lowStockResult.Result);
        var lowStock = Assert.IsType<IEnumerable<InventoryResponseDto>>(lowStockOk.Value, exactMatch: false).ToList();

        Assert.Equal(2, lowStock.Count);
        Assert.Equal("Critical Low Item", lowStock[0].ProductName);
        Assert.Equal("Boundary Low Item", lowStock[1].ProductName);
        Assert.All(lowStock, item => Assert.Equal("LowStock", item.StockStatus));

        var outStockResult = await _controller.GetOutOfStock();
        var outStockOk = Assert.IsType<OkObjectResult>(outStockResult.Result);
        var outStock = Assert.IsType<IEnumerable<InventoryResponseDto>>(outStockOk.Value, exactMatch: false).ToList();

        Assert.Single(outStock);
        Assert.Equal("Zero Stock Item", outStock[0].ProductName);
        Assert.Equal("OutOfStock", outStock[0].StockStatus);

        var replenishResult = await _controller.GetReplenishmentNeeded();
        var replenishOk = Assert.IsType<OkObjectResult>(replenishResult.Result);
        var replenish = Assert.IsType<IEnumerable<InventoryResponseDto>>(replenishOk.Value, exactMatch: false).ToList();

        Assert.Equal(3, replenish.Count);
        Assert.Equal("Zero Stock Item", replenish[0].ProductName);
        Assert.Equal("Critical Low Item", replenish[1].ProductName);
        Assert.Equal("Boundary Low Item", replenish[2].ProductName);
    }

    [Fact]
    public async Task LowStock_WhenAllStockHealthy_ShouldReturnEmptyList()
    {
        await SeedProductWithReorderAsync("Healthy Item", 100m, stockQuantity: 30, reorderLevel: 10);

        var result = await _controller.GetLowStock();

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var items = Assert.IsType<IEnumerable<InventoryResponseDto>>(okResult.Value, exactMatch: false).ToList();
        Assert.Empty(items);
    }
}
