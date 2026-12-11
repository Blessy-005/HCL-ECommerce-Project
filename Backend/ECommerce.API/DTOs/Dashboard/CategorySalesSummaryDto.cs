namespace ECommerce.API.DTOs.Dashboard;

public class CategorySalesSummaryDto
{
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public int ProductCount { get; set; }
    public int TotalStock { get; set; }
    public int UnitsSold { get; set; }
    public decimal TotalRevenue { get; set; }
}
