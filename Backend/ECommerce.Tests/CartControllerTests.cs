using ECommerce.API.Controllers;
using ECommerce.API.DTOs.Cart;
using ECommerce.API.Models;
using ECommerce.Tests.TestHelpers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Tests;

public class CartControllerTests : SqliteTestBase
{
    private readonly CartController _controller;

    public CartControllerTests()
    {
        _controller = new CartController(Context);
    }

    [Fact]
    public async Task GetCart_WithoutUserClaim_ShouldReturnUnauthorized()
    {
        SetUser(_controller, null);

        var result = await _controller.GetCart();

        Assert.IsType<UnauthorizedResult>(result.Result);
    }

    [Fact]
    public async Task GetCart_WhenNoCartExists_ShouldCreateAndReturnEmptyCart()
    {
        var user = await SeedUserAsync();
        SetUser(_controller, user.UserId);

        var result = await _controller.GetCart();

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var cartDto = Assert.IsType<CartResponseDto>(okResult.Value);

        Assert.Empty(cartDto.Items);
        Assert.Equal(0m, cartDto.TotalAmount);
        Assert.Equal(1, await Context.Carts.CountAsync(c => c.UserId == user.UserId));
    }

    [Fact]
    public async Task GetCart_WithExistingItems_ShouldReturnMappedItemsAndTotal()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Keyboard", 1200m, 5);

        var cart = new Cart
        {
            UserId = user.UserId,
            CreatedAt = DateTime.UtcNow,
            CartItems = new List<CartItem>
            {
                new() { ProductId = product.ProductId, Quantity = 2 }
            }
        };
        Context.Carts.Add(cart);
        await Context.SaveChangesAsync();

        SetUser(_controller, user.UserId);

        var result = await _controller.GetCart();

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var cartDto = Assert.IsType<CartResponseDto>(okResult.Value);

        var item = Assert.Single(cartDto.Items);
        Assert.Equal("Keyboard", item.ProductName);
        Assert.Equal(2, item.Quantity);
        Assert.Equal(2400m, item.Subtotal);
        Assert.Equal(2400m, cartDto.TotalAmount);
    }

    [Fact]
    public async Task AddItem_WithoutUserClaim_ShouldReturnUnauthorized()
    {
        SetUser(_controller, null);

        var result = await _controller.AddItem(new AddCartItemDto { ProductId = 1, Quantity = 1 });

        Assert.IsType<UnauthorizedResult>(result.Result);
    }

    [Fact]
    public async Task AddItem_MissingProduct_ShouldReturnNotFound()
    {
        var user = await SeedUserAsync();
        SetUser(_controller, user.UserId);

        var result = await _controller.AddItem(new AddCartItemDto { ProductId = 999, Quantity = 1 });

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.Equal("Product not found.", notFound.Value);
    }

    [Fact]
    public async Task AddItem_ProductWithoutInventory_ShouldReturnConflict()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("No Stock Config", 500m, stockQuantity: null);
        SetUser(_controller, user.UserId);

        var result = await _controller.AddItem(new AddCartItemDto
        {
            ProductId = product.ProductId,
            Quantity = 1
        });

        var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Equal("Inventory is not configured for this product.", conflict.Value);
    }

    [Fact]
    public async Task AddItem_QuantityExceedsStock_ShouldReturnConflict()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Mouse", 500m, stockQuantity: 3);
        SetUser(_controller, user.UserId);

        var result = await _controller.AddItem(new AddCartItemDto
        {
            ProductId = product.ProductId,
            Quantity = 4
        });

        var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Equal("Only 3 units are currently available.", conflict.Value);
    }

    [Fact]
    public async Task AddItem_ValidProduct_ShouldAddAndIncrementQuantity()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Monitor", 10000m, stockQuantity: 5);
        SetUser(_controller, user.UserId);

        var firstResult = await _controller.AddItem(new AddCartItemDto
        {
            ProductId = product.ProductId,
            Quantity = 2
        });

        var firstOk = Assert.IsType<OkObjectResult>(firstResult.Result);
        var firstCart = Assert.IsType<CartResponseDto>(firstOk.Value);
        Assert.Equal(2, firstCart.Items.Single().Quantity);
        Assert.Equal(20000m, firstCart.TotalAmount);

        var secondResult = await _controller.AddItem(new AddCartItemDto
        {
            ProductId = product.ProductId,
            Quantity = 2
        });

        var secondOk = Assert.IsType<OkObjectResult>(secondResult.Result);
        var secondCart = Assert.IsType<CartResponseDto>(secondOk.Value);
        Assert.Equal(4, secondCart.Items.Single().Quantity);
        Assert.Equal(40000m, secondCart.TotalAmount);
    }

    [Fact]
    public async Task AddItem_ExistingPlusRequestedExceedsStock_ShouldReturnConflict()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Headset", 1500m, stockQuantity: 3);
        SetUser(_controller, user.UserId);

        await _controller.AddItem(new AddCartItemDto { ProductId = product.ProductId, Quantity = 2 });

        var result = await _controller.AddItem(new AddCartItemDto
        {
            ProductId = product.ProductId,
            Quantity = 2
        });

        var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Equal("Only 3 units are currently available.", conflict.Value);
        Assert.Equal(2, (await Context.CartItems.SingleAsync()).Quantity);
    }

    [Fact]
    public async Task UpdateItem_WithoutUserClaim_ShouldReturnUnauthorized()
    {
        SetUser(_controller, null);

        var result = await _controller.UpdateItem(1, new UpdateCartItemDto { Quantity = 2 });

        Assert.IsType<UnauthorizedResult>(result.Result);
    }

    [Fact]
    public async Task UpdateItem_AnotherUsersItem_ShouldReturnNotFound()
    {
        var owner = await SeedUserAsync("owner@example.com");
        var otherUser = await SeedUserAsync("other@example.com");
        var product = await SeedProductAsync("Webcam", 2500m, stockQuantity: 5);

        SetUser(_controller, owner.UserId);
        var added = await _controller.AddItem(new AddCartItemDto { ProductId = product.ProductId, Quantity = 1 });
        var cartItemId = Assert.IsType<CartResponseDto>(Assert.IsType<OkObjectResult>(added.Result).Value).Items.Single().CartItemId;

        SetUser(_controller, otherUser.UserId);
        var result = await _controller.UpdateItem(cartItemId, new UpdateCartItemDto { Quantity = 2 });

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.Equal("Cart item not found.", notFound.Value);
    }

    [Fact]
    public async Task UpdateItem_QuantityExceedsStock_ShouldReturnConflict()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("SSD", 4000m, stockQuantity: 2);
        SetUser(_controller, user.UserId);

        var added = await _controller.AddItem(new AddCartItemDto { ProductId = product.ProductId, Quantity = 1 });
        var cartItemId = Assert.IsType<CartResponseDto>(Assert.IsType<OkObjectResult>(added.Result).Value).Items.Single().CartItemId;

        var result = await _controller.UpdateItem(cartItemId, new UpdateCartItemDto { Quantity = 5 });

        var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Equal("Only 2 units are currently available.", conflict.Value);
    }

    [Fact]
    public async Task UpdateItem_ValidQuantity_ShouldUpdateAndReturnCart()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("RAM", 3000m, stockQuantity: 10);
        SetUser(_controller, user.UserId);

        var added = await _controller.AddItem(new AddCartItemDto { ProductId = product.ProductId, Quantity = 1 });
        var cartItemId = Assert.IsType<CartResponseDto>(Assert.IsType<OkObjectResult>(added.Result).Value).Items.Single().CartItemId;

        var result = await _controller.UpdateItem(cartItemId, new UpdateCartItemDto { Quantity = 4 });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var updatedCart = Assert.IsType<CartResponseDto>(okResult.Value);
        Assert.Equal(4, updatedCart.Items.Single().Quantity);
        Assert.Equal(12000m, updatedCart.TotalAmount);
    }

    [Fact]
    public async Task RemoveItem_ValidItem_ShouldRemoveFromDatabase()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Cable", 250m, stockQuantity: 10);
        SetUser(_controller, user.UserId);

        var added = await _controller.AddItem(new AddCartItemDto { ProductId = product.ProductId, Quantity = 1 });
        var cartItemId = Assert.IsType<CartResponseDto>(Assert.IsType<OkObjectResult>(added.Result).Value).Items.Single().CartItemId;

        var result = await _controller.RemoveItem(cartItemId);

        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.Equal("Cart item removed successfully.", okResult.Value);
        Assert.Empty(await Context.CartItems.ToListAsync());
    }

    [Fact]
    public async Task RemoveItem_AnotherUsersItem_ShouldReturnNotFound()
    {
        var owner = await SeedUserAsync("owner2@example.com");
        var otherUser = await SeedUserAsync("other2@example.com");
        var product = await SeedProductAsync("Charger", 900m, stockQuantity: 5);

        SetUser(_controller, owner.UserId);
        var added = await _controller.AddItem(new AddCartItemDto { ProductId = product.ProductId, Quantity = 1 });
        var cartItemId = Assert.IsType<CartResponseDto>(Assert.IsType<OkObjectResult>(added.Result).Value).Items.Single().CartItemId;

        SetUser(_controller, otherUser.UserId);
        var result = await _controller.RemoveItem(cartItemId);

        Assert.IsType<NotFoundObjectResult>(result);
        Assert.Equal(1, await Context.CartItems.CountAsync());
    }

    [Fact]
    public async Task ClearCart_NoCartExists_ShouldReturnNotFound()
    {
        var user = await SeedUserAsync();
        SetUser(_controller, user.UserId);

        var result = await _controller.ClearCart();

        var notFound = Assert.IsType<NotFoundObjectResult>(result);
        Assert.Equal("Cart not found.", notFound.Value);
    }

    [Fact]
    public async Task ClearCart_ValidCart_ShouldOnlyClearCurrentUsersItems()
    {
        var user1 = await SeedUserAsync("u1@example.com");
        var user2 = await SeedUserAsync("u2@example.com");
        var product = await SeedProductAsync("USB Hub", 700m, stockQuantity: 10);

        SetUser(_controller, user1.UserId);
        await _controller.AddItem(new AddCartItemDto { ProductId = product.ProductId, Quantity = 2 });

        SetUser(_controller, user2.UserId);
        await _controller.AddItem(new AddCartItemDto { ProductId = product.ProductId, Quantity = 1 });

        SetUser(_controller, user1.UserId);
        var result = await _controller.ClearCart();

        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.Equal("Cart cleared successfully.", okResult.Value);

        Assert.Empty(await Context.CartItems.Where(ci => ci.Cart.UserId == user1.UserId).ToListAsync());
        Assert.Single(await Context.CartItems.Where(ci => ci.Cart.UserId == user2.UserId).ToListAsync());
    }
}
