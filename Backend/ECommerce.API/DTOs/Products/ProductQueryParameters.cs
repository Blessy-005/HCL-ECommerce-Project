namespace ECommerce.API.DTOs.Products;

public class ProductQueryParameters
{
    public string? Search { get; set; }
    public int? CategoryId { get; set; }
    public decimal? MinPrice { get; set; }
    public decimal? MaxPrice { get; set; }

    public bool HasAnyFilter() =>
        !string.IsNullOrWhiteSpace(Search)
        || CategoryId.HasValue
        || MinPrice.HasValue
        || MaxPrice.HasValue;
}
