using ECommerce.API.DTOs.Products;
using ECommerce.API.Services.Common;
using ECommerce.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class ProductsController : ControllerBase
{
    private readonly IProductService _productService;

    public ProductsController(IProductService productService)
    {
        _productService = productService;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ProductResponseDto>>> GetProducts(
        [FromQuery] ProductQueryParameters? query = null)
    {
        if (query == null || !query.HasAnyFilter())
        {
            var products = await _productService.GetAllAsync();
            return Ok(products);
        }

        var result = await _productService.FilterAsync(query);
        return result.Status switch
        {
            ServiceStatus.Ok => Ok(result.Data),
            ServiceStatus.BadRequest => BadRequest(result.ErrorMessage),
            _ => StatusCode(500)
        };
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ProductResponseDto>> GetProduct(int id)
    {
        var result = await _productService.GetByIdAsync(id);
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
    public async Task<ActionResult<ProductResponseDto>> CreateProduct(CreateProductDto request)
    {
        var result = await _productService.CreateAsync(request);
        return result.Status switch
        {
            ServiceStatus.Created => CreatedAtAction(
                nameof(GetProduct),
                new { id = result.Data!.ProductId },
                result.Data),
            ServiceStatus.BadRequest => BadRequest(result.ErrorMessage),
            _ => StatusCode(500)
        };
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateProduct(int id, UpdateProductDto request)
    {
        var result = await _productService.UpdateAsync(id, request);
        return result.Status switch
        {
            ServiceStatus.NoContent => NoContent(),
            ServiceStatus.BadRequest => BadRequest(result.ErrorMessage),
            ServiceStatus.NotFound => NotFound(result.ErrorMessage),
            _ => StatusCode(500)
        };
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteProduct(int id)
    {
        var result = await _productService.DeleteAsync(id);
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
