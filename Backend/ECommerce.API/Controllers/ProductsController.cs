using ECommerce.API.Data;
using ECommerce.API.DTOs;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class ProductsController : ControllerBase
{
    private readonly ECommerceDbContext _context;

    public ProductsController(ECommerceDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Product>>> GetProducts()
    {
        return await _context.Products
            .Include(p => p.Category)
            .ToListAsync();
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Product>> GetProduct(int id)
    {
        var product = await _context.Products
            .Include(p => p.Category)
            .FirstOrDefaultAsync(p => p.ProductId == id);

        if (product == null)
            return NotFound();

        return product;
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Product>> CreateProduct(ProductRequestDto request)
    {
        var categoryExists = await _context.Categories
            .AnyAsync(c => c.CategoryId == request.CategoryId);

        if (!categoryExists)
            return BadRequest("Invalid CategoryId.");

        var product = new Product
        {
            ProductName = request.ProductName,
            Description = request.Description,
            Price = request.Price,
            CategoryId = request.CategoryId,
            CreatedAt = DateTime.UtcNow
        };

        _context.Products.Add(product);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetProduct),
            new { id = product.ProductId },
            product);
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateProduct(int id, ProductRequestDto request)
    {
        var product = await _context.Products.FindAsync(id);

        if (product == null)
            return NotFound();

        var categoryExists = await _context.Categories
            .AnyAsync(c => c.CategoryId == request.CategoryId);

        if (!categoryExists)
            return BadRequest("Invalid CategoryId.");

        product.ProductName = request.ProductName;
        product.Description = request.Description;
        product.Price = request.Price;
        product.CategoryId = request.CategoryId;

        await _context.SaveChangesAsync();

        return NoContent();
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteProduct(int id)
    {
        var product = await _context.Products.FindAsync(id);

        if (product == null)
            return NotFound();

        var isReferenced = await _context.OrderItems.AnyAsync(oi => oi.ProductId == id)
            || await _context.CartItems.AnyAsync(ci => ci.ProductId == id)
            || await _context.Inventories.AnyAsync(i => i.ProductId == id);

        if (isReferenced)
            return Conflict("Cannot delete product because it is referenced by inventory, carts, or orders.");

        _context.Products.Remove(product);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}

