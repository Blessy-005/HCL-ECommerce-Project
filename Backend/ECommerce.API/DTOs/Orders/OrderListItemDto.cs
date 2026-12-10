namespace ECommerce.API.DTOs.Orders;

public class OrderListItemDto
{
    public int OrderId { get; set; }
    public DateTime OrderDate { get; set; }
    public decimal TotalAmount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string DeliveryAddress { get; set; } = string.Empty;
    public string? PaymentStatus { get; set; }
    public int ItemCount { get; set; }
}
