using System.ComponentModel.DataAnnotations;

namespace ECommerce.API.DTOs.Inventory;

public class CreateInventoryDto
{
    [Range(1, int.MaxValue)]
    public int ProductId { get; set; }

    [Range(0, int.MaxValue)]
    public int StockQuantity { get; set; }

    [Range(0, int.MaxValue)]
    public int ReorderLevel { get; set; } = 10;
}
