namespace ECommerce.API.DTOs.Products;

public class ProductQueryParameters
{
    public const int DefaultPageNumber = 1;
    public const int DefaultPageSize = 10;
    public const int MaxPageSize = 50;

    public string? Search { get; set; }
    public int? CategoryId { get; set; }
    public decimal? MinPrice { get; set; }
    public decimal? MaxPrice { get; set; }
    public string? SortBy { get; set; } = "name";
    public string? SortOrder { get; set; } = "asc";
    public int PageNumber { get; set; } = DefaultPageNumber;
    public int PageSize { get; set; } = DefaultPageSize;

    public bool HasAnyFilter() =>
        !string.IsNullOrWhiteSpace(Search)
        || CategoryId.HasValue
        || MinPrice.HasValue
        || MaxPrice.HasValue;
}
