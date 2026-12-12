using ECommerce.API.Data;
using ECommerce.API.DTOs.Inventory;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class InventoryController : ControllerBase
{
    private readonly ECommerceDbContext _context;
    private readonly ILogger<InventoryController> _logger;

    public InventoryController(
        ECommerceDbContext context,
        ILogger<InventoryController>? logger = null)
    {
        _context = context;
        _logger = logger ?? NullLogger<InventoryController>.Instance;
    }

    private static string ResolveStockStatus(int stockQuantity, int reorderLevel)
    {
        if (stockQuantity <= 0)
            return "OutOfStock";

        if (stockQuantity <= reorderLevel)
            return "LowStock";

        return "Normal";
    }

    private static InventoryResponseDto MapInventory(Inventory inventory)
    {
        return new InventoryResponseDto
        {
            InventoryId = inventory.InventoryId,
            ProductId = inventory.ProductId,
            ProductName = inventory.Product?.ProductName ?? string.Empty,
            CategoryName = inventory.Product?.Category?.CategoryName ?? string.Empty,
            Price = inventory.Product?.Price ?? 0m,
            IsProductActive = inventory.Product?.IsActive ?? false,
            StockQuantity = inventory.StockQuantity,
            ReorderLevel = inventory.ReorderLevel,
            StockStatus = ResolveStockStatus(inventory.StockQuantity, inventory.ReorderLevel),
            NeedsReplenishment = inventory.StockQuantity <= inventory.ReorderLevel,
            LastUpdated = inventory.LastUpdated
        };
    }

    private IQueryable<Inventory> QueryInventoryWithDetails()
    {
        return _context.Inventories
            .Include(i => i.Product)
                .ThenInclude(p => p.Category);
    }

    // GET: api/inventory
    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IEnumerable<InventoryResponseDto>>> GetInventory(
        [FromQuery] string? search = null)
    {
        var query = QueryInventoryWithDetails().AsNoTracking();

        var trimmedSearch = search?.Trim();
        if (!string.IsNullOrEmpty(trimmedSearch))
        {
            var pattern = $"%{trimmedSearch}%";
            query = query.Where(i =>
                EF.Functions.Like(i.Product.ProductName, pattern) ||
                EF.Functions.Like(i.Product.Category.CategoryName, pattern));
        }

        var inventory = await query
            .OrderBy(i => i.Product.ProductName)
            .ThenBy(i => i.InventoryId)
            .ToListAsync();

        return Ok(inventory.Select(MapInventory).ToList());
    }

    // GET: api/inventory/{id}
    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<InventoryResponseDto>> GetInventoryById(int id)
    {
        if (id <= 0)
            return BadRequest("Valid InventoryId is required.");

        var inventory = await QueryInventoryWithDetails()
            .AsNoTracking()
            .FirstOrDefaultAsync(i => i.InventoryId == id);

        if (inventory == null)
            return NotFound("Inventory record not found.");

        return Ok(MapInventory(inventory));
    }

    // GET: api/inventory/product/{productId}
    [HttpGet("product/{productId:int}")]
    public async Task<ActionResult<InventoryResponseDto>> GetInventoryByProductId(
        int productId)
    {
        if (productId <= 0)
            return BadRequest("Valid ProductId is required.");

        var inventory = await QueryInventoryWithDetails()
            .AsNoTracking()
            .FirstOrDefaultAsync(i => i.ProductId == productId);

        if (inventory == null)
            return NotFound("Inventory record not found.");

        return Ok(MapInventory(inventory));
    }

    // GET: api/inventory/low-stock
    [HttpGet("low-stock")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IEnumerable<InventoryResponseDto>>> GetLowStock()
    {
        var items = await QueryInventoryWithDetails()
            .AsNoTracking()
            .Where(i => i.StockQuantity > 0 && i.StockQuantity <= i.ReorderLevel)
            .OrderBy(i => i.StockQuantity)
            .ThenBy(i => i.Product.ProductName)
            .ToListAsync();

        return Ok(items.Select(MapInventory).ToList());
    }

    // GET: api/inventory/out-of-stock
    [HttpGet("out-of-stock")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IEnumerable<InventoryResponseDto>>> GetOutOfStock()
    {
        var items = await QueryInventoryWithDetails()
            .AsNoTracking()
            .Where(i => i.StockQuantity == 0)
            .OrderBy(i => i.Product.ProductName)
            .ToListAsync();

        return Ok(items.Select(MapInventory).ToList());
    }

    // GET: api/inventory/replenishment
    [HttpGet("replenishment")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IEnumerable<InventoryResponseDto>>> GetReplenishmentNeeded()
    {
        var items = await QueryInventoryWithDetails()
            .AsNoTracking()
            .Where(i => i.StockQuantity <= i.ReorderLevel)
            .OrderBy(i => i.StockQuantity)
            .ThenBy(i => i.Product.ProductName)
            .ToListAsync();

        return Ok(items.Select(MapInventory).ToList());
    }

    // POST: api/inventory
    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<InventoryResponseDto>> CreateInventory(
        CreateInventoryDto request)
    {
        if (request.ProductId <= 0)
            return BadRequest("Valid ProductId is required.");

        if (request.StockQuantity < 0)
            return BadRequest("Stock quantity cannot be negative.");

        if (request.ReorderLevel < 0)
            return BadRequest("Reorder level cannot be negative.");

        var product = await _context.Products
            .Include(p => p.Category)
            .FirstOrDefaultAsync(p => p.ProductId == request.ProductId);

        if (product == null)
            return NotFound("Product not found.");

        var existingInventory = await _context.Inventories
            .AnyAsync(i => i.ProductId == request.ProductId);

        if (existingInventory)
            return Conflict("Inventory already exists for this product.");

        var inventory = new Inventory
        {
            ProductId = request.ProductId,
            StockQuantity = request.StockQuantity,
            ReorderLevel = request.ReorderLevel,
            LastUpdated = DateTime.UtcNow
        };

        _context.Inventories.Add(inventory);
        await _context.SaveChangesAsync();

        inventory.Product = product;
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
        if (productId <= 0)
            return BadRequest("Valid ProductId is required.");

        if (request.StockQuantity < 0)
            return BadRequest("Stock quantity cannot be negative.");

        if (request.ReorderLevel.HasValue && request.ReorderLevel.Value < 0)
            return BadRequest("Reorder level cannot be negative.");

        var inventory = await QueryInventoryWithDetails()
            .FirstOrDefaultAsync(i => i.ProductId == productId);

        if (inventory == null)
            return NotFound("Inventory record not found.");

        inventory.StockQuantity = request.StockQuantity;
        if (request.ReorderLevel.HasValue)
            inventory.ReorderLevel = request.ReorderLevel.Value;

        inventory.LastUpdated = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return Ok(MapInventory(inventory));
    }

    // PUT: api/inventory/product/{productId}/increase
    [HttpPut("product/{productId:int}/increase")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<InventoryResponseDto>> IncreaseStock(
        int productId,
        AdjustStockDto request)
    {
        if (productId <= 0)
            return BadRequest("Valid ProductId is required.");

        if (request.Quantity <= 0)
            return BadRequest("Adjustment quantity must be greater than zero.");

        var inventory = await QueryInventoryWithDetails()
            .FirstOrDefaultAsync(i => i.ProductId == productId);

        if (inventory == null)
            return NotFound("Inventory record not found.");

        if (int.MaxValue - inventory.StockQuantity < request.Quantity)
            return BadRequest("Adjusted stock quantity exceeds maximum supported limit.");

        inventory.StockQuantity += request.Quantity;
        inventory.LastUpdated = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        _logger.LogInformation(
            "Inventory increased: ProductId={ProductId}, Added={Delta}, NewStock={StockQuantity}.",
            productId,
            request.Quantity,
            inventory.StockQuantity);

        return Ok(MapInventory(inventory));
    }

    // PUT: api/inventory/product/{productId}/decrease
    [HttpPut("product/{productId:int}/decrease")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<InventoryResponseDto>> DecreaseStock(
        int productId,
        AdjustStockDto request)
    {
        if (productId <= 0)
            return BadRequest("Valid ProductId is required.");

        if (request.Quantity <= 0)
            return BadRequest("Adjustment quantity must be greater than zero.");

        var inventory = await QueryInventoryWithDetails()
            .FirstOrDefaultAsync(i => i.ProductId == productId);

        if (inventory == null)
            return NotFound("Inventory record not found.");

        if (inventory.StockQuantity < request.Quantity)
        {
            _logger.LogWarning(
                "Rejected stock decrease below zero for ProductId={ProductId}: Available={Available}, Requested={Requested}.",
                productId,
                inventory.StockQuantity,
                request.Quantity);
            return BadRequest("Insufficient stock. Cannot reduce stock below zero.");
        }

        inventory.StockQuantity -= request.Quantity;
        inventory.LastUpdated = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        _logger.LogInformation(
            "Inventory decreased: ProductId={ProductId}, Subtracted={Delta}, NewStock={StockQuantity}.",
            productId,
            request.Quantity,
            inventory.StockQuantity);

        return Ok(MapInventory(inventory));
    }
}
