using System.ComponentModel.DataAnnotations;

namespace ECommerce.API.DTOs;

public class RegisterRequestDto
{
    [Required]
    [StringLength(100, MinimumLength = 2)]
    public string FullName { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(150)]
    public string Email { get; set; } = string.Empty;

    [Required]
    [MinLength(8)]
    [RegularExpression(@"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,100}$",
        ErrorMessage = "Password must be 8-100 characters and include uppercase, lowercase, and a number.")]
    public string Password { get; set; } = string.Empty;
}
