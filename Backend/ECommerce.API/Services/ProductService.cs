using ECommerce.API.DTOs.Products;
using ECommerce.API.Models;
using ECommerce.API.Repositories.Interfaces;
using ECommerce.API.Services.Common;
using ECommerce.API.Services.Interfaces;

namespace ECommerce.API.Services;

public class ProductService : IProductService
{
    private readonly IProductRepository _productRepository;
    private readonly ICategoryRepository _categoryRepository;

    public ProductService(
        IProductRepository productRepository,
        ICategoryRepository categoryRepository)
    {
        _productRepository = productRepository;
        _categoryRepository = categoryRepository;
    }

    private static ProductResponseDto MapToDto(Product product) => new()
    {
        ProductId = product.ProductId,
        ProductName = product.ProductName,
        Description = product.Description,
        Price = product.Price,
        CategoryId = product.CategoryId,
        CategoryName = product.Category?.CategoryName ?? string.Empty,
        IsActive = product.IsActive,
        CreatedAt = product.CreatedAt,
        Category = product.Category == null
            ? null
            : new CategorySummaryDto
            {
                CategoryId = product.Category.CategoryId,
                CategoryName = product.Category.CategoryName
            }
    };

    private static string? ValidateProductInput(
        string? productName,
        string? description,
        decimal price,
        int categoryId)
    {
        if (string.IsNullOrWhiteSpace(productName))
            return "Product name is required.";

        var trimmed = productName.Trim();
        if (trimmed.Length < 2 || trimmed.Length > 150)
            return "Product name must be between 2 and 150 characters.";

        if (description != null && description.Length > 1000)
            return "Description cannot exceed 1000 characters.";

        if (price <= 0)
            return "Price must be greater than zero.";

        if (categoryId <= 0)
            return "Valid CategoryId is required.";

        return null;
    }

    public async Task<IEnumerable<ProductResponseDto>> GetAllAsync()
    {
        var products = await _productRepository.GetAllWithCategoryAsync();
        return products.Select(MapToDto).ToList();
    }

    public async Task<IEnumerable<ProductResponseDto>> SearchAsync(string? search)
    {
        if (string.IsNullOrWhiteSpace(search))
            return await GetAllAsync();

        var products = await _productRepository.SearchAsync(search.Trim());
        return products.Select(MapToDto).ToList();
    }

    private static string? ValidateQueryParameters(ProductQueryParameters query, out ProductQueryParameters normalized)
    {
        normalized = new ProductQueryParameters();

        if (query.CategoryId.HasValue && query.CategoryId.Value <= 0)
            return "CategoryId must be greater than zero.";

        if (query.MinPrice.HasValue && query.MinPrice.Value < 0)
            return "Minimum price cannot be negative.";

        if (query.MaxPrice.HasValue && query.MaxPrice.Value < 0)
            return "Maximum price cannot be negative.";

        if (query.MinPrice.HasValue && query.MaxPrice.HasValue && query.MinPrice.Value > query.MaxPrice.Value)
            return "Minimum price cannot exceed maximum price.";

        if (query.PageNumber < 1)
            return "Page number must be at least 1.";

        if (query.PageSize < 1 || query.PageSize > ProductQueryParameters.MaxPageSize)
            return $"Page size must be between 1 and {ProductQueryParameters.MaxPageSize}.";

        var sortBy = string.IsNullOrWhiteSpace(query.SortBy)
            ? "name"
            : query.SortBy.Trim().ToLowerInvariant();
        if (sortBy is not ("name" or "price"))
            return "SortBy must be 'name' or 'price'.";

        var sortOrder = string.IsNullOrWhiteSpace(query.SortOrder)
            ? "asc"
            : query.SortOrder.Trim().ToLowerInvariant();
        if (sortOrder is not ("asc" or "desc"))
            return "SortOrder must be 'asc' or 'desc'.";

        normalized = new ProductQueryParameters
        {
            Search = query.Search?.Trim(),
            CategoryId = query.CategoryId,
            MinPrice = query.MinPrice,
            MaxPrice = query.MaxPrice,
            SortBy = sortBy,
            SortOrder = sortOrder,
            PageNumber = query.PageNumber,
            PageSize = query.PageSize
        };

        return null;
    }

    public async Task<ServiceResult<IEnumerable<ProductResponseDto>>> FilterAsync(ProductQueryParameters query)
    {
        if (query == null || !query.HasAnyFilter())
            return ServiceResult<IEnumerable<ProductResponseDto>>.Ok(await GetAllAsync());

        var validationError = ValidateQueryParameters(query, out var normalized);
        if (validationError != null)
            return ServiceResult<IEnumerable<ProductResponseDto>>.BadRequest(validationError);

        var products = await _productRepository.FilterAsync(normalized);
        return ServiceResult<IEnumerable<ProductResponseDto>>.Ok(products.Select(MapToDto).ToList());
    }

    public async Task<ServiceResult<PagedProductResponseDto>> GetPagedAsync(ProductQueryParameters query)
    {
        query ??= new ProductQueryParameters();

        var validationError = ValidateQueryParameters(query, out var normalized);
        if (validationError != null)
            return ServiceResult<PagedProductResponseDto>.BadRequest(validationError);

        var (items, totalCount) = await _productRepository.GetPagedAsync(normalized);
        var totalPages = totalCount == 0
            ? 0
            : (int)Math.Ceiling(totalCount / (double)normalized.PageSize);

        var response = new PagedProductResponseDto
        {
            Items = items.Select(MapToDto).ToList(),
            TotalCount = totalCount,
            TotalPages = totalPages,
            CurrentPage = normalized.PageNumber,
            PageSize = normalized.PageSize,
            HasPreviousPage = normalized.PageNumber > 1 && totalCount > 0,
            HasNextPage = normalized.PageNumber < totalPages
        };

        return ServiceResult<PagedProductResponseDto>.Ok(response);
    }

    public async Task<ServiceResult<ProductResponseDto>> GetByIdAsync(int id)
    {
        if (id <= 0)
            return ServiceResult<ProductResponseDto>.BadRequest("Invalid product ID.");

        var product = await _productRepository.GetByIdWithCategoryAsync(id);
        if (product == null)
            return ServiceResult<ProductResponseDto>.NotFound("Product not found.");

        return ServiceResult<ProductResponseDto>.Ok(MapToDto(product));
    }

    public async Task<ServiceResult<ProductResponseDto>> CreateAsync(CreateProductDto request)
    {
        if (request == null)
            return ServiceResult<ProductResponseDto>.BadRequest("Request payload is required.");

        var validationError = ValidateProductInput(
            request.ProductName,
            request.Description,
            request.Price,
            request.CategoryId);

        if (validationError != null)
            return ServiceResult<ProductResponseDto>.BadRequest(validationError);

        if (!await _categoryRepository.ExistsAsync(request.CategoryId))
            return ServiceResult<ProductResponseDto>.BadRequest("Invalid CategoryId.");

        var product = new Product
        {
            ProductName = request.ProductName.Trim(),
            Description = request.Description?.Trim(),
            Price = request.Price,
            CategoryId = request.CategoryId,
            IsActive = request.IsActive,
            CreatedAt = DateTime.UtcNow
        };

        var created = await _productRepository.AddAsync(product);
        return ServiceResult<ProductResponseDto>.Created(MapToDto(created));
    }

    public async Task<ServiceResult<bool>> UpdateAsync(int id, UpdateProductDto request)
    {
        if (id <= 0)
            return ServiceResult<bool>.BadRequest("Invalid product ID.");

        if (request == null)
            return ServiceResult<bool>.BadRequest("Request payload is required.");

        var validationError = ValidateProductInput(
            request.ProductName,
            request.Description,
            request.Price,
            request.CategoryId);

        if (validationError != null)
            return ServiceResult<bool>.BadRequest(validationError);

        var existing = await _productRepository.GetByIdAsync(id);
        if (existing == null)
            return ServiceResult<bool>.NotFound("Product not found.");

        if (!await _categoryRepository.ExistsAsync(request.CategoryId))
            return ServiceResult<bool>.BadRequest("Invalid CategoryId.");

        existing.ProductName = request.ProductName.Trim();
        existing.Description = request.Description?.Trim();
        existing.Price = request.Price;
        existing.CategoryId = request.CategoryId;
        existing.IsActive = request.IsActive;

        await _productRepository.UpdateAsync(existing);
        return ServiceResult<bool>.NoContent();
    }

    public async Task<ServiceResult<bool>> DeleteAsync(int id)
    {
        if (id <= 0)
            return ServiceResult<bool>.BadRequest("Invalid product ID.");

        var existing = await _productRepository.GetByIdAsync(id);
        if (existing == null)
            return ServiceResult<bool>.NotFound("Product not found.");

        if (await _productRepository.IsReferencedAsync(id))
            return ServiceResult<bool>.Conflict(
                "Cannot delete product because it is referenced by inventory, carts, or orders.");

        await _productRepository.DeleteAsync(existing);
        return ServiceResult<bool>.NoContent();
    }
}
