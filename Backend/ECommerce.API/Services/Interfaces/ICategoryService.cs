using ECommerce.API.DTOs.Categories;
using ECommerce.API.Services.Common;

namespace ECommerce.API.Services.Interfaces;

public interface ICategoryService
{
    Task<IEnumerable<CategoryResponseDto>> GetAllAsync();
    Task<ServiceResult<CategoryResponseDto>> GetByIdAsync(int id);
    Task<ServiceResult<CategoryResponseDto>> CreateAsync(CreateCategoryDto request);
    Task<ServiceResult<bool>> UpdateAsync(int id, UpdateCategoryDto request);
    Task<ServiceResult<bool>> DeleteAsync(int id);
}
