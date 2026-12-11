using ECommerce.API.Data;
using ECommerce.API.DTOs.Dashboard;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.API.Controllers;

[Route("api/dashboard")]
[ApiController]
[Authorize(Roles = "Admin")]
public class DashboardController : ControllerBase
{
    private readonly ECommerceDbContext _context;

    public DashboardController(ECommerceDbContext context)
    {
        _context = context;
    }

    private bool IsSqliteProvider() =>
        string.Equals(
            _context.Database.ProviderName,
            "Microsoft.EntityFrameworkCore.Sqlite",
            StringComparison.Ordinal);

    private async Task<decimal> SumOrderTotalAsync(IQueryable<Order> ordersQuery, bool isSqlite)
    {
        if (isSqlite)
        {
            var sum = await ordersQuery.SumAsync(o => (double?)o.TotalAmount) ?? 0d;
            return Math.Round((decimal)sum, 2, MidpointRounding.AwayFromZero);
        }

        return await ordersQuery.SumAsync(o => (decimal?)o.TotalAmount) ?? 0m;
    }

    // GET: api/dashboard/summary
    [HttpGet("summary")]
    public async Task<ActionResult<DashboardSummaryDto>> GetSummary()
    {
        var isSqlite = IsSqliteProvider();

        var totalOrders = await _context.Orders.CountAsync();
        var pendingOrders = await _context.Orders.CountAsync(o => o.Status == "Pending");
        var completedOrders = await _context.Orders.CountAsync(o => o.Status == "Completed");
        var cancelledOrders = await _context.Orders.CountAsync(o => o.Status == "Cancelled");

        var totalSales = await SumOrderTotalAsync(
            _context.Orders.Where(o => o.Status != "Cancelled"),
            isSqlite);

        var completedSales = await SumOrderTotalAsync(
            _context.Orders.Where(o => o.Status == "Completed"),
            isSqlite);

        var totalProducts = await _context.Products.CountAsync();
        var activeProducts = await _context.Products.CountAsync(p => p.IsActive);

        var totalCustomers = await _context.Users
            .CountAsync(u => u.Role.RoleName == "Customer");

        var totalAvailableStock = await _context.Inventories
            .SumAsync(i => (int?)i.StockQuantity) ?? 0;

        var lowStockCount = await _context.Inventories
            .CountAsync(i => i.StockQuantity > 0 && i.StockQuantity <= i.ReorderLevel);

        var outOfStockCount = await _context.Inventories
            .CountAsync(i => i.StockQuantity == 0);

        return Ok(new DashboardSummaryDto
        {
            TotalSales = totalSales,
            CompletedSales = completedSales,
            TotalOrders = totalOrders,
            PendingOrders = pendingOrders,
            CompletedOrders = completedOrders,
            CancelledOrders = cancelledOrders,
            TotalProducts = totalProducts,
            ActiveProducts = activeProducts,
            TotalCustomers = totalCustomers,
            TotalAvailableStock = totalAvailableStock,
            LowStockCount = lowStockCount,
            OutOfStockCount = outOfStockCount
        });
    }

    // GET: api/dashboard/sales-summary
    [HttpGet("sales-summary")]
    public async Task<ActionResult<SalesSummaryResponseDto>> GetSalesSummary()
    {
        var isSqlite = IsSqliteProvider();

        var activeOrderItems = _context.OrderItems
            .AsNoTracking()
            .Where(oi => oi.Order.Status != "Cancelled");

        List<ProductSalesSummaryDto> productSales;
        if (isSqlite)
        {
            var rawProductSales = await activeOrderItems
                .GroupBy(oi => new
                {
                    oi.ProductId,
                    oi.Product.ProductName,
                    CategoryName = oi.Product.Category.CategoryName
                })
                .Select(g => new
                {
                    g.Key.ProductId,
                    g.Key.ProductName,
                    g.Key.CategoryName,
                    OrderCount = g.Select(oi => oi.OrderId).Distinct().Count(),
                    UnitsSold = g.Sum(oi => oi.Quantity),
                    TotalRevenue = g.Sum(oi => (double)(oi.Quantity * oi.UnitPrice))
                })
                .ToListAsync();

            productSales = rawProductSales
                .Select(x => new ProductSalesSummaryDto
                {
                    ProductId = x.ProductId,
                    ProductName = x.ProductName,
                    CategoryName = x.CategoryName,
                    OrderCount = x.OrderCount,
                    UnitsSold = x.UnitsSold,
                    TotalRevenue = Math.Round((decimal)x.TotalRevenue, 2, MidpointRounding.AwayFromZero)
                })
                .OrderByDescending(x => x.TotalRevenue)
                .ThenBy(x => x.ProductName)
                .ToList();
        }
        else
        {
            productSales = await activeOrderItems
                .GroupBy(oi => new
                {
                    oi.ProductId,
                    oi.Product.ProductName,
                    CategoryName = oi.Product.Category.CategoryName
                })
                .Select(g => new ProductSalesSummaryDto
                {
                    ProductId = g.Key.ProductId,
                    ProductName = g.Key.ProductName,
                    CategoryName = g.Key.CategoryName,
                    OrderCount = g.Select(oi => oi.OrderId).Distinct().Count(),
                    UnitsSold = g.Sum(oi => oi.Quantity),
                    TotalRevenue = g.Sum(oi => oi.Quantity * oi.UnitPrice)
                })
                .OrderByDescending(x => x.TotalRevenue)
                .ThenBy(x => x.ProductName)
                .ToListAsync();
        }

        // Aggregate category stock separately from sales so multi-order products never duplicate stock counts
        var categoryStockStats = await _context.Categories
            .AsNoTracking()
            .Select(c => new
            {
                c.CategoryId,
                c.CategoryName,
                ProductCount = c.Products.Count(),
                TotalStock = c.Products.Sum(p => (int?)(p.Inventory != null ? p.Inventory.StockQuantity : 0)) ?? 0
            })
            .ToListAsync();

        Dictionary<int, (int UnitsSold, decimal TotalRevenue)> categorySalesMap;
        if (isSqlite)
        {
            var rawCatSales = await activeOrderItems
                .GroupBy(oi => oi.Product.CategoryId)
                .Select(g => new
                {
                    CategoryId = g.Key,
                    UnitsSold = g.Sum(oi => oi.Quantity),
                    TotalRevenue = g.Sum(oi => (double)(oi.Quantity * oi.UnitPrice))
                })
                .ToListAsync();

            categorySalesMap = rawCatSales.ToDictionary(
                x => x.CategoryId,
                x => (x.UnitsSold, Math.Round((decimal)x.TotalRevenue, 2, MidpointRounding.AwayFromZero)));
        }
        else
        {
            var rawCatSales = await activeOrderItems
                .GroupBy(oi => oi.Product.CategoryId)
                .Select(g => new
                {
                    CategoryId = g.Key,
                    UnitsSold = g.Sum(oi => oi.Quantity),
                    TotalRevenue = g.Sum(oi => oi.Quantity * oi.UnitPrice)
                })
                .ToListAsync();

            categorySalesMap = rawCatSales.ToDictionary(
                x => x.CategoryId,
                x => (x.UnitsSold, x.TotalRevenue));
        }

        var categorySales = categoryStockStats
            .Select(c =>
            {
                categorySalesMap.TryGetValue(c.CategoryId, out var sales);
                return new CategorySalesSummaryDto
                {
                    CategoryId = c.CategoryId,
                    CategoryName = c.CategoryName,
                    ProductCount = c.ProductCount,
                    TotalStock = c.TotalStock,
                    UnitsSold = sales.UnitsSold,
                    TotalRevenue = sales.TotalRevenue
                };
            })
            .OrderByDescending(c => c.TotalRevenue)
            .ThenBy(c => c.CategoryName)
            .ToList();

        var totalSales = await SumOrderTotalAsync(
            _context.Orders.Where(o => o.Status != "Cancelled"),
            isSqlite);

        var completedSales = await SumOrderTotalAsync(
            _context.Orders.Where(o => o.Status == "Completed"),
            isSqlite);

        var totalUnitsSold = await activeOrderItems
            .SumAsync(oi => (int?)oi.Quantity) ?? 0;

        return Ok(new SalesSummaryResponseDto
        {
            TotalSales = totalSales,
            CompletedSales = completedSales,
            TotalUnitsSold = totalUnitsSold,
            ProductSales = productSales,
            CategorySales = categorySales
        });
    }
}
