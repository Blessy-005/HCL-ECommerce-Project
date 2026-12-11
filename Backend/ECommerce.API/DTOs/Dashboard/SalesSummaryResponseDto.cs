namespace ECommerce.API.DTOs.Dashboard;

public class SalesSummaryResponseDto
{
    public decimal TotalSales { get; set; }
    public decimal CompletedSales { get; set; }
    public int TotalUnitsSold { get; set; }
    public List<ProductSalesSummaryDto> ProductSales { get; set; } = new();
    public List<CategorySalesSummaryDto> CategorySales { get; set; } = new();
}
