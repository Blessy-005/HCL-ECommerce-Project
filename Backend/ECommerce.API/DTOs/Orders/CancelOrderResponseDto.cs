namespace ECommerce.API.DTOs.Orders;

public class CancelOrderResponseDto
{
    public int OrderId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}
