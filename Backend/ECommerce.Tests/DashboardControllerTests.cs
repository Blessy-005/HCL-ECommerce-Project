using ECommerce.API.Controllers;
using ECommerce.API.DTOs.Dashboard;
using ECommerce.API.Models;
using ECommerce.Tests.TestHelpers;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Tests;

public class DashboardControllerTests : SqliteTestBase
{
    private readonly DashboardController _controller;

    public DashboardControllerTests()
    {
        _controller = new DashboardController(Context);
    }

    [Fact]
    public async Task GetSummary_EmptyDatabase_ShouldReturnZeroTotals()
    {
        var result = await _controller.GetSummary();

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<DashboardSummaryDto>(ok.Value);

        Assert.Equal(0m, dto.TotalSales);
        Assert.Equal(0m, dto.CompletedSales);
        Assert.Equal(0, dto.TotalOrders);
        Assert.Equal(0, dto.TotalProducts);
        Assert.Equal(0, dto.TotalCustomers);
        Assert.Equal(0, dto.TotalAvailableStock);
        Assert.Equal(0, dto.LowStockCount);
        Assert.Equal(0, dto.OutOfStockCount);
    }

    [Fact]
    public async Task GetSummary_WithMixedOrdersCustomersAndStock_ShouldAggregateAccurately()
    {
        await SeedUserAsync("admin1@test.com", "Admin User", "Admin");
        var cust1 = await SeedUserAsync("cust1@test.com", "Customer One", "Customer");
        var cust2 = await SeedUserAsync("cust2@test.com", "Customer Two", "Customer");

        var mouse = await SeedProductAsync("Wireless Mouse", 500m, stockQuantity: 25, categoryName: "Electronics");
        var stand = await SeedProductAsync("Laptop Stand", 1000m, stockQuantity: 4, categoryName: "Accessories");
        var cable = await SeedProductAsync("HDMI Cable", 300m, stockQuantity: 0, categoryName: "Accessories");
        cable.IsActive = false;
        await Context.SaveChangesAsync();

        // Pending order (500 * 2 = 1000), Completed order (1000 * 1 = 1000), Cancelled order (500 * 3 = 1500 excluded from sales)
        Context.Orders.AddRange(
            new Order
            {
                UserId = cust1.UserId,
                OrderDate = DateTime.UtcNow.AddDays(-2),
                TotalAmount = 1000m,
                Status = "Pending",
                DeliveryAddress = "10 MG Road, Bengaluru",
                OrderItems = new List<OrderItem>
                {
                    new() { ProductId = mouse.ProductId, Quantity = 2, UnitPrice = 500m }
                }
            },
            new Order
            {
                UserId = cust2.UserId,
                OrderDate = DateTime.UtcNow.AddDays(-1),
                TotalAmount = 1000m,
                Status = "Completed",
                DeliveryAddress = "22 Anna Salai, Chennai",
                OrderItems = new List<OrderItem>
                {
                    new() { ProductId = stand.ProductId, Quantity = 1, UnitPrice = 1000m }
                }
            },
            new Order
            {
                UserId = cust1.UserId,
                OrderDate = DateTime.UtcNow,
                TotalAmount = 1500m,
                Status = "Cancelled",
                DeliveryAddress = "10 MG Road, Bengaluru",
                OrderItems = new List<OrderItem>
                {
                    new() { ProductId = mouse.ProductId, Quantity = 3, UnitPrice = 500m }
                }
            });
        await Context.SaveChangesAsync();

        var result = await _controller.GetSummary();

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<DashboardSummaryDto>(ok.Value);

        Assert.Equal(2000m, dto.TotalSales);
        Assert.Equal(1000m, dto.CompletedSales);
        Assert.Equal(3, dto.TotalOrders);
        Assert.Equal(1, dto.PendingOrders);
        Assert.Equal(1, dto.CompletedOrders);
        Assert.Equal(1, dto.CancelledOrders);
        Assert.Equal(3, dto.TotalProducts);
        Assert.Equal(2, dto.ActiveProducts);
        Assert.Equal(2, dto.TotalCustomers); // excludes Admin
        Assert.Equal(29, dto.TotalAvailableStock); // 25 + 4 + 0
        Assert.Equal(1, dto.LowStockCount); // stand (4 <= 10)
        Assert.Equal(1, dto.OutOfStockCount); // cable (0)
    }

    [Fact]
    public async Task GetSalesSummary_MultipleOrdersAndCategories_ShouldNotDoubleCountStockOrCancelledRevenue()
    {
        var customer = await SeedUserAsync("buyer@test.com", "Buyer", "Customer");
        var mouse = await SeedProductAsync("Wireless Mouse", 600m, stockQuantity: 20, categoryName: "Electronics");
        var desk = await SeedProductAsync("Standing Desk", 5000m, stockQuantity: 3, categoryName: "Furniture");

        // Wireless Mouse appears in TWO active orders + ONE cancelled order
        // Its category stock must remain 20 (NOT 40 or 60)
        Context.Orders.AddRange(
            new Order
            {
                UserId = customer.UserId,
                OrderDate = DateTime.UtcNow.AddDays(-2),
                TotalAmount = 6200m,
                Status = "Completed",
                DeliveryAddress = "12 Residency Road",
                OrderItems = new List<OrderItem>
                {
                    new() { ProductId = mouse.ProductId, Quantity = 2, UnitPrice = 600m },
                    new() { ProductId = desk.ProductId, Quantity = 1, UnitPrice = 5000m }
                }
            },
            new Order
            {
                UserId = customer.UserId,
                OrderDate = DateTime.UtcNow.AddDays(-1),
                TotalAmount = 600m,
                Status = "Pending",
                DeliveryAddress = "12 Residency Road",
                OrderItems = new List<OrderItem>
                {
                    new() { ProductId = mouse.ProductId, Quantity = 1, UnitPrice = 600m }
                }
            },
            new Order
            {
                UserId = customer.UserId,
                OrderDate = DateTime.UtcNow,
                TotalAmount = 3000m,
                Status = "Cancelled",
                DeliveryAddress = "12 Residency Road",
                OrderItems = new List<OrderItem>
                {
                    new() { ProductId = mouse.ProductId, Quantity = 5, UnitPrice = 600m }
                }
            });
        await Context.SaveChangesAsync();

        var result = await _controller.GetSalesSummary();

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<SalesSummaryResponseDto>(ok.Value);

        Assert.Equal(6800m, dto.TotalSales);
        Assert.Equal(6200m, dto.CompletedSales);
        Assert.Equal(4, dto.TotalUnitsSold); // 2 + 1 + 1 (excludes 5 cancelled)

        Assert.Equal(2, dto.ProductSales.Count);
        Assert.Equal("Standing Desk", dto.ProductSales[0].ProductName);
        Assert.Equal(1, dto.ProductSales[0].OrderCount);
        Assert.Equal(1, dto.ProductSales[0].UnitsSold);
        Assert.Equal(5000m, dto.ProductSales[0].TotalRevenue);

        Assert.Equal("Wireless Mouse", dto.ProductSales[1].ProductName);
        Assert.Equal(2, dto.ProductSales[1].OrderCount);
        Assert.Equal(3, dto.ProductSales[1].UnitsSold);
        Assert.Equal(1800m, dto.ProductSales[1].TotalRevenue);

        var electronics = dto.CategorySales.Single(c => c.CategoryName == "Electronics");
        Assert.Equal(1, electronics.ProductCount);
        Assert.Equal(20, electronics.TotalStock); // Not multiplied by order count
        Assert.Equal(3, electronics.UnitsSold);
        Assert.Equal(1800m, electronics.TotalRevenue);

        var furniture = dto.CategorySales.Single(c => c.CategoryName == "Furniture");
        Assert.Equal(1, furniture.ProductCount);
        Assert.Equal(3, furniture.TotalStock);
        Assert.Equal(1, furniture.UnitsSold);
        Assert.Equal(5000m, furniture.TotalRevenue);
    }
}
