using ECommerce.API.Data;
using ECommerce.API.DTOs.Orders;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using System.Security.Claims;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class OrdersController : ControllerBase
{
    private readonly ECommerceDbContext _context;
    private readonly ILogger<OrdersController> _logger;

    public OrdersController(
        ECommerceDbContext context,
        ILogger<OrdersController>? logger = null)
    {
        _context = context;
        _logger = logger ?? NullLogger<OrdersController>.Instance;
    }

    private int? GetCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(userId, out var id) ? id : null;
    }

    private static OrderResponseDto MapOrder(Order order)
    {
        var items = order.OrderItems.Select(item =>
            new OrderItemResponseDto
            {
                OrderItemId = item.OrderItemId,
                ProductId = item.ProductId,
                ProductName = item.Product.ProductName,
                Quantity = item.Quantity,
                UnitPrice = item.UnitPrice,
                Subtotal = item.UnitPrice * item.Quantity
            }).ToList();

        return new OrderResponseDto
        {
            OrderId = order.OrderId,
            OrderDate = order.OrderDate,
            TotalAmount = order.TotalAmount,
            Status = order.Status,
            DeliveryAddress = order.DeliveryAddress,
            PaymentStatus = order.Payment?.PaymentStatus,
            Items = items
        };
    }

    // POST: api/orders
    [HttpPost]
    public async Task<ActionResult<OrderResponseDto>> PlaceOrder(
        [FromBody] PlaceOrderRequestDto? request)
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        var trimmedAddress = request?.DeliveryAddress?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmedAddress))
            return BadRequest("Delivery address is required.");

        if (trimmedAddress.Length < 10 || trimmedAddress.Length > 500)
            return BadRequest("Delivery address must be between 10 and 500 characters.");

        var cart = await _context.Carts
            .Include(c => c.CartItems)
            .ThenInclude(ci => ci.Product)
            .FirstOrDefaultAsync(c => c.UserId == userId.Value);

        if (cart == null || cart.CartItems.Count == 0)
            return BadRequest("Your cart is empty.");

        var invalidQuantityItem = cart.CartItems.FirstOrDefault(ci => ci.Quantity <= 0);
        if (invalidQuantityItem != null)
            return BadRequest("Cart item quantity must be greater than zero.");

        var inactiveItem = cart.CartItems.FirstOrDefault(ci => !ci.Product.IsActive);
        if (inactiveItem != null)
            return BadRequest($"{inactiveItem.Product.ProductName} is currently unavailable.");

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        // Atomically check and deduct stock for every cart item.
        foreach (var item in cart.CartItems)
        {
            var affectedRows = await _context.Inventories
                .Where(i =>
                    i.ProductId == item.ProductId &&
                    i.StockQuantity >= item.Quantity)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(
                        i => i.StockQuantity,
                        i => i.StockQuantity - item.Quantity)
                    .SetProperty(
                        i => i.LastUpdated,
                        DateTime.UtcNow));

            if (affectedRows == 0)
            {
                var inventory = await _context.Inventories
                    .AsNoTracking()
                    .FirstOrDefaultAsync(i => i.ProductId == item.ProductId);

                await transaction.RollbackAsync();

                if (inventory == null)
                {
                    _logger.LogWarning(
                        "Checkout failed for UserId={UserId}: inventory not configured for ProductId={ProductId}.",
                        userId.Value,
                        item.ProductId);
                    return Conflict(
                        $"Inventory is not configured for {item.Product.ProductName}.");
                }

                _logger.LogWarning(
                    "Checkout failed for UserId={UserId}: insufficient stock for ProductId={ProductId} (Available={Available}, Requested={Requested}).",
                    userId.Value,
                    item.ProductId,
                    inventory.StockQuantity,
                    item.Quantity);
                return Conflict(
                    $"Insufficient stock for {item.Product.ProductName}. " +
                    $"Available: {inventory.StockQuantity}, requested: {item.Quantity}.");
            }
        }

        var order = new Order
        {
            UserId = userId.Value,
            OrderDate = DateTime.UtcNow,
            Status = "Pending",
            DeliveryAddress = trimmedAddress,
            TotalAmount = cart.CartItems.Sum(
                item => item.Product.Price * item.Quantity),

            OrderItems = cart.CartItems.Select(item =>
                new OrderItem
                {
                    ProductId = item.ProductId,
                    Product = item.Product,
                    Quantity = item.Quantity,
                    UnitPrice = item.Product.Price
                }).ToList()
        };

        _context.Orders.Add(order);
        await _context.SaveChangesAsync();

        _context.CartItems.RemoveRange(cart.CartItems);
        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        _logger.LogInformation(
            "Order placed: OrderId={OrderId}, UserId={UserId}, TotalAmount={TotalAmount}, ItemCount={ItemCount}.",
            order.OrderId,
            userId.Value,
            order.TotalAmount,
            order.OrderItems.Count);

        return CreatedAtAction(
            nameof(GetOrderById),
            new { id = order.OrderId },
            MapOrder(order));
    }

    // GET: api/orders
    [HttpGet]
    public async Task<ActionResult<IEnumerable<OrderListItemDto>>> GetMyOrders()
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        var orders = await _context.Orders
            .Where(o => o.UserId == userId.Value)
            .OrderByDescending(o => o.OrderDate)
            .Select(o => new OrderListItemDto
            {
                OrderId = o.OrderId,
                OrderDate = o.OrderDate,
                TotalAmount = o.TotalAmount,
                Status = o.Status,
                DeliveryAddress = o.DeliveryAddress,
                PaymentStatus = o.Payment != null ? o.Payment.PaymentStatus : null,
                ItemCount = o.OrderItems.Count
            })
            .ToListAsync();

        return Ok(orders);
    }

    // GET: api/orders/{id}
    [HttpGet("{id:int}")]
    public async Task<ActionResult<OrderResponseDto>> GetOrderById(int id)
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        var order = await _context.Orders
            .Include(o => o.Payment)
            .Include(o => o.OrderItems)
            .ThenInclude(oi => oi.Product)
            .FirstOrDefaultAsync(o =>
                o.OrderId == id &&
                o.UserId == userId.Value);

        if (order == null)
            return NotFound("Order not found.");

        return Ok(MapOrder(order));
    }

    // PUT: api/orders/{id}/cancel
    [HttpPut("{id:int}/cancel")]
    public async Task<ActionResult<CancelOrderResponseDto>> CancelOrder(int id)
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        var order = await _context.Orders
            .Include(o => o.Payment)
            .Include(o => o.OrderItems)
            .ThenInclude(oi => oi.Product)
            .FirstOrDefaultAsync(o =>
                o.OrderId == id &&
                o.UserId == userId.Value);

        if (order == null)
            return NotFound("Order not found.");

        if (order.Status != "Pending")
            return BadRequest("Only pending orders can be cancelled.");

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        // Change status only if it is still Pending.
        var affectedOrders = await _context.Orders
            .Where(o =>
                o.OrderId == id &&
                o.UserId == userId.Value &&
                o.Status == "Pending")
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(o => o.Status, "Cancelled"));

        if (affectedOrders == 0)
        {
            await transaction.RollbackAsync();
            return Conflict("This order has already been processed.");
        }

        // Restore stock for every item in the cancelled order.
        foreach (var item in order.OrderItems)
        {
            var affectedInventory = await _context.Inventories
                .Where(i => i.ProductId == item.ProductId)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(
                        i => i.StockQuantity,
                        i => i.StockQuantity + item.Quantity)
                    .SetProperty(
                        i => i.LastUpdated,
                        DateTime.UtcNow));

            if (affectedInventory == 0)
            {
                await transaction.RollbackAsync();
                return Conflict(
                    $"Could not restore inventory for {item.Product.ProductName}. " +
                    "Please contact an administrator.");
            }
        }

        await transaction.CommitAsync();

        order.Status = "Cancelled";

        _logger.LogInformation(
            "Order cancelled and stock restored: OrderId={OrderId}, UserId={UserId}, RestoredItems={ItemCount}.",
            order.OrderId,
            userId.Value,
            order.OrderItems.Count);

        return Ok(new CancelOrderResponseDto
        {
            OrderId = order.OrderId,
            Status = order.Status,
            Message = "Order cancelled successfully. Stock has been restored."
        });
    }
}
