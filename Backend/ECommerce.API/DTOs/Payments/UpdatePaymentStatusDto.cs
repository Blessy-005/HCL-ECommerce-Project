using System.ComponentModel.DataAnnotations;

namespace ECommerce.API.DTOs.Payments;

public class UpdatePaymentStatusDto
{
    [Required]
    [RegularExpression("^(Completed|Failed)$",
        ErrorMessage = "Payment status must be Completed or Failed.")]
    public string PaymentStatus { get; set; } = string.Empty;
}
