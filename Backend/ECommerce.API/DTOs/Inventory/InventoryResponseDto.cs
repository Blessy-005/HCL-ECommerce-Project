namespace ECommerce.API.DTOs.Inventory;

public class InventoryResponseDto
{
    public int InventoryId { get; set; }
    public int ProductId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public bool IsProductActive { get; set; }
    public int StockQuantity { get; set; }
    public int ReorderLevel { get; set; }
    public string StockStatus { get; set; } = "Normal";
    public bool NeedsReplenishment { get; set; }
    public DateTime LastUpdated { get; set; }
}
