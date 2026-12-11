namespace ECommerce.API.DTOs.Dashboard;

public class ProductSalesSummaryDto
{
    public int ProductId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public int OrderCount { get; set; }
    public int UnitsSold { get; set; }
    public decimal TotalRevenue { get; set; }
}
