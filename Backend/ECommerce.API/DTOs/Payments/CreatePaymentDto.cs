using System.ComponentModel.DataAnnotations;

namespace ECommerce.API.DTOs.Payments;

public class CreatePaymentDto
{
    [Range(1, int.MaxValue)]
    public int OrderId { get; set; }

    [Required]
    [RegularExpression("^(UPI|Card|CashOnDelivery)$",
        ErrorMessage = "Payment method must be UPI, Card, or CashOnDelivery.")]
    public string PaymentMethod { get; set; } = string.Empty;
}
