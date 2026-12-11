using System.ComponentModel.DataAnnotations;

namespace ECommerce.API.DTOs.Inventory;

public class AdjustStockDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Adjustment quantity must be greater than zero.")]
    public int Quantity { get; set; }
}
