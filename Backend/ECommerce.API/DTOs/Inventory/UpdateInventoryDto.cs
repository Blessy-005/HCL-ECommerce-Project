using System.ComponentModel.DataAnnotations;

namespace ECommerce.API.DTOs.Inventory;

public class UpdateInventoryDto
{
    [Range(0, int.MaxValue)]
    public int StockQuantity { get; set; }
}
