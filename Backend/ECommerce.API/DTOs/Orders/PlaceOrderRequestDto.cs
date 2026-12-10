using System.ComponentModel.DataAnnotations;

namespace ECommerce.API.DTOs.Orders;

public class PlaceOrderRequestDto
{
    [Required(ErrorMessage = "Delivery address is required.")]
    [StringLength(500, MinimumLength = 10, ErrorMessage = "Delivery address must be between 10 and 500 characters.")]
    public string DeliveryAddress { get; set; } = string.Empty;
}
