using ECommerce.API.Data;
using ECommerce.API.DTOs.Cart;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class CartController : ControllerBase
{
    private readonly ECommerceDbContext _context;

    public CartController(ECommerceDbContext context)
    {
        _context = context;
    }

    private int? GetCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(userId, out var id) ? id : null;
    }

    private async Task<Cart> GetOrCreateCartAsync(int userId)
    {
        var cart = await _context.Carts
            .Include(c => c.CartItems)
            .ThenInclude(ci => ci.Product)
            .FirstOrDefaultAsync(c => c.UserId == userId);

        if (cart != null)
            return cart;

        cart = new Cart
        {
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        };

        _context.Carts.Add(cart);
        await _context.SaveChangesAsync();

        return cart;
    }

    private static CartResponseDto MapCart(Cart cart)
    {
        var items = cart.CartItems
            .OrderBy(item => item.Product.ProductName)
            .ThenBy(item => item.CartItemId)
            .Select(item =>
                new CartItemResponseDto
                {
                    CartItemId = item.CartItemId,
                    ProductId = item.ProductId,
                    ProductName = item.Product.ProductName,
                    Price = item.Product.Price,
                    Quantity = item.Quantity,
                    Subtotal = item.Product.Price * item.Quantity
                }).ToList();

        return new CartResponseDto
        {
            CartId = cart.CartId,
            Items = items,
            TotalAmount = items.Sum(item => item.Subtotal)
        };
    }

    [HttpGet]
    public async Task<ActionResult<CartResponseDto>> GetCart()
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        var cart = await GetOrCreateCartAsync(userId.Value);
        return Ok(MapCart(cart));
    }

    [HttpPost("items")]
    public async Task<ActionResult<CartResponseDto>> AddItem(
        AddCartItemDto request)
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        if (request == null || request.ProductId <= 0)
            return BadRequest("Valid ProductId is required.");

        if (request.Quantity <= 0)
            return BadRequest("Quantity must be greater than zero.");

        var product = await _context.Products
            .FirstOrDefaultAsync(p => p.ProductId == request.ProductId);

        if (product == null)
            return NotFound("Product not found.");

        if (!product.IsActive)
            return BadRequest("Product is currently unavailable.");

        var inventory = await _context.Inventories
            .FirstOrDefaultAsync(i => i.ProductId == request.ProductId);

        if (inventory == null)
            return Conflict("Inventory is not configured for this product.");

        var cart = await GetOrCreateCartAsync(userId.Value);

        var existingItem = cart.CartItems
            .FirstOrDefault(item => item.ProductId == request.ProductId);

        var requestedQuantity = request.Quantity +
            (existingItem?.Quantity ?? 0);

        if (requestedQuantity > inventory.StockQuantity)
            return Conflict(
                $"Only {inventory.StockQuantity} units are currently available.");

        if (existingItem != null)
        {
            existingItem.Quantity = requestedQuantity;
        }
        else
        {
            cart.CartItems.Add(new CartItem
            {
                ProductId = product.ProductId,
                Quantity = request.Quantity
            });
        }

        await _context.SaveChangesAsync();

        var updatedCart = await _context.Carts
            .Include(c => c.CartItems)
            .ThenInclude(ci => ci.Product)
            .FirstAsync(c => c.CartId == cart.CartId);

        return Ok(MapCart(updatedCart));
    }

    [HttpPut("items/{id:int}")]
    public async Task<ActionResult<CartResponseDto>> UpdateItem(
        int id, UpdateCartItemDto request)
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        if (id <= 0)
            return BadRequest("Invalid cart item ID.");

        if (request == null || request.Quantity <= 0)
            return BadRequest("Quantity must be greater than zero.");

        var item = await _context.CartItems
            .Include(ci => ci.Cart)
            .Include(ci => ci.Product)
            .FirstOrDefaultAsync(ci =>
                ci.CartItemId == id &&
                ci.Cart.UserId == userId.Value);

        if (item == null)
            return NotFound("Cart item not found.");

        if (!item.Product.IsActive)
            return BadRequest("Product is currently unavailable.");

        var inventory = await _context.Inventories
            .FirstOrDefaultAsync(i => i.ProductId == item.ProductId);

        if (inventory == null)
            return Conflict("Inventory is not configured for this product.");

        if (request.Quantity > inventory.StockQuantity)
            return Conflict(
                $"Only {inventory.StockQuantity} units are currently available.");

        item.Quantity = request.Quantity;

        await _context.SaveChangesAsync();

        var cart = await _context.Carts
            .Include(c => c.CartItems)
            .ThenInclude(ci => ci.Product)
            .FirstAsync(c => c.CartId == item.CartId);

        return Ok(MapCart(cart));
    }

    [HttpDelete("items/{id:int}")]
    public async Task<IActionResult> RemoveItem(int id)
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        if (id <= 0)
            return BadRequest("Invalid cart item ID.");

        var item = await _context.CartItems
            .Include(ci => ci.Cart)
            .FirstOrDefaultAsync(ci =>
                ci.CartItemId == id &&
                ci.Cart.UserId == userId.Value);

        if (item == null)
            return NotFound("Cart item not found.");

        _context.CartItems.Remove(item);
        await _context.SaveChangesAsync();

        return Ok("Cart item removed successfully.");
    }

    [HttpDelete]
    public async Task<IActionResult> ClearCart()
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        var cart = await _context.Carts
            .Include(c => c.CartItems)
            .FirstOrDefaultAsync(c => c.UserId == userId.Value);

        if (cart == null)
            return NotFound("Cart not found.");

        _context.CartItems.RemoveRange(cart.CartItems);
        await _context.SaveChangesAsync();

        return Ok("Cart cleared successfully.");
    }
}
