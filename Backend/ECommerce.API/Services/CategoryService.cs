using ECommerce.API.DTOs.Categories;
using ECommerce.API.Models;
using ECommerce.API.Repositories.Interfaces;
using ECommerce.API.Services.Common;
using ECommerce.API.Services.Interfaces;

namespace ECommerce.API.Services;

public class CategoryService : ICategoryService
{
    private readonly ICategoryRepository _categoryRepository;

    public CategoryService(ICategoryRepository categoryRepository)
    {
        _categoryRepository = categoryRepository;
    }

    private static CategoryResponseDto MapToDto(Category category) => new()
    {
        CategoryId = category.CategoryId,
        CategoryName = category.CategoryName,
        Description = category.Description,
        IsActive = category.IsActive
    };

    private static string? ValidateCategoryInput(string? categoryName, string? description)
    {
        if (string.IsNullOrWhiteSpace(categoryName))
            return "Category name is required.";

        var trimmed = categoryName.Trim();
        if (trimmed.Length < 2 || trimmed.Length > 100)
            return "Category name must be between 2 and 100 characters.";

        if (description != null && description.Length > 500)
            return "Description cannot exceed 500 characters.";

        return null;
    }

    public async Task<IEnumerable<CategoryResponseDto>> GetAllAsync()
    {
        var categories = await _categoryRepository.GetAllAsync();
        return categories.Select(MapToDto).ToList();
    }

    public async Task<ServiceResult<CategoryResponseDto>> GetByIdAsync(int id)
    {
        if (id <= 0)
            return ServiceResult<CategoryResponseDto>.BadRequest("Invalid category ID.");

        var category = await _categoryRepository.GetByIdAsync(id);
        if (category == null)
            return ServiceResult<CategoryResponseDto>.NotFound("Category not found.");

        return ServiceResult<CategoryResponseDto>.Ok(MapToDto(category));
    }

    public async Task<ServiceResult<CategoryResponseDto>> CreateAsync(CreateCategoryDto request)
    {
        if (request == null)
            return ServiceResult<CategoryResponseDto>.BadRequest("Request payload is required.");

        var validationError = ValidateCategoryInput(request.CategoryName, request.Description);
        if (validationError != null)
            return ServiceResult<CategoryResponseDto>.BadRequest(validationError);

        var trimmedName = request.CategoryName.Trim();
        if (await _categoryRepository.ExistsByNameAsync(trimmedName))
            return ServiceResult<CategoryResponseDto>.Conflict("Category already exists.");

        var category = new Category
        {
            CategoryName = trimmedName,
            Description = request.Description?.Trim(),
            IsActive = request.IsActive
        };

        var created = await _categoryRepository.AddAsync(category);
        return ServiceResult<CategoryResponseDto>.Created(MapToDto(created));
    }

    public async Task<ServiceResult<bool>> UpdateAsync(int id, UpdateCategoryDto request)
    {
        if (id <= 0)
            return ServiceResult<bool>.BadRequest("Invalid category ID.");

        if (request == null)
            return ServiceResult<bool>.BadRequest("Request payload is required.");

        var validationError = ValidateCategoryInput(request.CategoryName, request.Description);
        if (validationError != null)
            return ServiceResult<bool>.BadRequest(validationError);

        var existing = await _categoryRepository.GetByIdAsync(id);
        if (existing == null)
            return ServiceResult<bool>.NotFound("Category not found.");

        var trimmedName = request.CategoryName.Trim();
        if (await _categoryRepository.ExistsByNameAsync(trimmedName, excludeCategoryId: id))
            return ServiceResult<bool>.Conflict("Category already exists.");

        existing.CategoryName = trimmedName;
        existing.Description = request.Description?.Trim();
        existing.IsActive = request.IsActive;

        await _categoryRepository.UpdateAsync(existing);
        return ServiceResult<bool>.NoContent();
    }

    public async Task<ServiceResult<bool>> DeleteAsync(int id)
    {
        if (id <= 0)
            return ServiceResult<bool>.BadRequest("Invalid category ID.");

        var existing = await _categoryRepository.GetByIdAsync(id);
        if (existing == null)
            return ServiceResult<bool>.NotFound("Category not found.");

        if (await _categoryRepository.HasProductsAsync(id))
            return ServiceResult<bool>.Conflict("Cannot delete category while products are assigned to it.");

        await _categoryRepository.DeleteAsync(existing);
        return ServiceResult<bool>.NoContent();
    }
}
