namespace ECommerce.API.DTOs.Products;

public class PagedProductResponseDto
{
    public IReadOnlyList<ProductResponseDto> Items { get; set; } = Array.Empty<ProductResponseDto>();
    public int TotalCount { get; set; }
    public int TotalPages { get; set; }
    public int CurrentPage { get; set; }
    public int PageSize { get; set; }
    public bool HasPreviousPage { get; set; }
    public bool HasNextPage { get; set; }
}
