using ECommerce.API.DTOs.Products;
using ECommerce.API.Services.Common;

namespace ECommerce.API.Services.Interfaces;

public interface IProductService
{
    Task<IEnumerable<ProductResponseDto>> GetAllAsync();
    Task<IEnumerable<ProductResponseDto>> SearchAsync(string? search);
    Task<ServiceResult<IEnumerable<ProductResponseDto>>> FilterAsync(ProductQueryParameters query);
    Task<ServiceResult<PagedProductResponseDto>> GetPagedAsync(ProductQueryParameters query);
    Task<ServiceResult<ProductResponseDto>> GetByIdAsync(int id);
    Task<ServiceResult<ProductResponseDto>> CreateAsync(CreateProductDto request);
    Task<ServiceResult<bool>> UpdateAsync(int id, UpdateProductDto request);
    Task<ServiceResult<bool>> DeleteAsync(int id);
}
