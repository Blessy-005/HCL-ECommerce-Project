using ECommerce.API.DTOs.Categories;
using ECommerce.API.Services.Common;
using ECommerce.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class CategoriesController : ControllerBase
{
    private readonly ICategoryService _categoryService;

    public CategoriesController(ICategoryService categoryService)
    {
        _categoryService = categoryService;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<CategoryResponseDto>>> GetCategories()
    {
        var categories = await _categoryService.GetAllAsync();
        return Ok(categories);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CategoryResponseDto>> GetCategory(int id)
    {
        var result = await _categoryService.GetByIdAsync(id);
        return result.Status switch
        {
            ServiceStatus.Ok => Ok(result.Data),
            ServiceStatus.BadRequest => BadRequest(result.ErrorMessage),
            ServiceStatus.NotFound => NotFound(result.ErrorMessage),
            _ => StatusCode(500)
        };
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<CategoryResponseDto>> CreateCategory(CreateCategoryDto request)
    {
        var result = await _categoryService.CreateAsync(request);
        return result.Status switch
        {
            ServiceStatus.Created => CreatedAtAction(
                nameof(GetCategory),
                new { id = result.Data!.CategoryId },
                result.Data),
            ServiceStatus.BadRequest => BadRequest(result.ErrorMessage),
            ServiceStatus.Conflict => Conflict(result.ErrorMessage),
            _ => StatusCode(500)
        };
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateCategory(int id, UpdateCategoryDto request)
    {
        var result = await _categoryService.UpdateAsync(id, request);
        return result.Status switch
        {
            ServiceStatus.NoContent => NoContent(),
            ServiceStatus.BadRequest => BadRequest(result.ErrorMessage),
            ServiceStatus.NotFound => NotFound(result.ErrorMessage),
            ServiceStatus.Conflict => Conflict(result.ErrorMessage),
            _ => StatusCode(500)
        };
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteCategory(int id)
    {
        var result = await _categoryService.DeleteAsync(id);
        return result.Status switch
        {
            ServiceStatus.NoContent => NoContent(),
            ServiceStatus.BadRequest => BadRequest(result.ErrorMessage),
            ServiceStatus.NotFound => NotFound(result.ErrorMessage),
            ServiceStatus.Conflict => Conflict(result.ErrorMessage),
            _ => StatusCode(500)
        };
    }
}
