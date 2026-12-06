using ECommerce.API.Data;
using ECommerce.API.DTOs.Orders;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class OrdersController : ControllerBase
{
    private readonly ECommerceDbContext _context;

    public OrdersController(ECommerceDbContext context)
    {
        _context = context;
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
            Items = items
        };
    }

    // POST: api/orders
    [HttpPost]
    public async Task<ActionResult<OrderResponseDto>> PlaceOrder()
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        var cart = await _context.Carts
            .Include(c => c.CartItems)
            .ThenInclude(ci => ci.Product)
            .FirstOrDefaultAsync(c => c.UserId == userId.Value);

        if (cart == null || !cart.CartItems.Any())
            return BadRequest("Your cart is empty.");

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        var order = new Order
        {
            UserId = userId.Value,
            OrderDate = DateTime.UtcNow,
            Status = "Pending",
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
            .FirstOrDefaultAsync(o =>
                o.OrderId == id &&
                o.UserId == userId.Value);

        if (order == null)
            return NotFound("Order not found.");

        if (order.Status != "Pending")
            return BadRequest(
                "Only pending orders can be cancelled.");

        order.Status = "Cancelled";

        await _context.SaveChangesAsync();

        return Ok(new CancelOrderResponseDto
        {
            OrderId = order.OrderId,
            Status = order.Status,
            Message = "Order cancelled successfully."
        });
    }
}
