using ECommerce.API.Data;
using ECommerce.API.DTOs.Inventory;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class InventoryController : ControllerBase
{
    private readonly ECommerceDbContext _context;

    public InventoryController(ECommerceDbContext context)
    {
        _context = context;
    }

    private static InventoryResponseDto MapInventory(Inventory inventory)
    {
        return new InventoryResponseDto
        {
            InventoryId = inventory.InventoryId,
            ProductId = inventory.ProductId,
            ProductName = inventory.Product.ProductName,
            StockQuantity = inventory.StockQuantity,
            LastUpdated = inventory.LastUpdated
        };
    }

    // GET: api/inventory
    [HttpGet]
    public async Task<ActionResult<IEnumerable<InventoryResponseDto>>> GetInventory()
    {
        var inventory = await _context.Set<Inventory>()
            .Include(i => i.Product)
            .OrderBy(i => i.Product.ProductName)
            .ToListAsync();

        return Ok(inventory.Select(MapInventory));
    }

    // GET: api/inventory/product/{productId}
    [HttpGet("product/{productId:int}")]
    public async Task<ActionResult<InventoryResponseDto>> GetInventoryByProductId(
        int productId)
    {
        var inventory = await _context.Set<Inventory>()
            .Include(i => i.Product)
            .FirstOrDefaultAsync(i => i.ProductId == productId);

        if (inventory == null)
            return NotFound("Inventory record not found.");

        return Ok(MapInventory(inventory));
    }

    // POST: api/inventory
    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<InventoryResponseDto>> CreateInventory(
        CreateInventoryDto request)
    {
        var product = await _context.Products
            .FirstOrDefaultAsync(p => p.ProductId == request.ProductId);

        if (product == null)
            return NotFound("Product not found.");

        var existingInventory = await _context.Set<Inventory>()
            .AnyAsync(i => i.ProductId == request.ProductId);

        if (existingInventory)
            return Conflict("Inventory already exists for this product.");

        var inventory = new Inventory
        {
            ProductId = request.ProductId,
            StockQuantity = request.StockQuantity,
            LastUpdated = DateTime.UtcNow
        };

        _context.Set<Inventory>().Add(inventory);
        await _context.SaveChangesAsync();

        await _context.Entry(inventory)
            .Reference(i => i.Product)
            .LoadAsync();

        var response = MapInventory(inventory);

        return CreatedAtAction(
            nameof(GetInventoryByProductId),
            new { productId = inventory.ProductId },
            response);
    }

    // PUT: api/inventory/product/{productId}
    [HttpPut("product/{productId:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<InventoryResponseDto>> UpdateInventory(
        int productId,
        UpdateInventoryDto request)
    {
        var inventory = await _context.Set<Inventory>()
            .Include(i => i.Product)
            .FirstOrDefaultAsync(i => i.ProductId == productId);

        if (inventory == null)
            return NotFound("Inventory record not found.");

        inventory.StockQuantity = request.StockQuantity;
        inventory.LastUpdated = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return Ok(MapInventory(inventory));
    }
}

