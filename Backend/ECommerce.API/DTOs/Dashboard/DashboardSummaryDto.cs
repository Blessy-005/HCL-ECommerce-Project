namespace ECommerce.API.DTOs.Dashboard;

public class DashboardSummaryDto
{
    public decimal TotalSales { get; set; }
    public decimal CompletedSales { get; set; }
    public int TotalOrders { get; set; }
    public int PendingOrders { get; set; }
    public int CompletedOrders { get; set; }
    public int CancelledOrders { get; set; }
    public int TotalProducts { get; set; }
    public int ActiveProducts { get; set; }
    public int TotalCustomers { get; set; }
    public int TotalAvailableStock { get; set; }
    public int LowStockCount { get; set; }
    public int OutOfStockCount { get; set; }
}
