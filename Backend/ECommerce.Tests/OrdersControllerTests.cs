using ECommerce.API.Controllers;
using ECommerce.API.Data;
using ECommerce.API.DTOs.Orders;
using ECommerce.API.Models;
using ECommerce.Tests.TestHelpers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Tests;

public class OrdersControllerTests : SqliteTestBase
{
    private readonly OrdersController _controller;

    public OrdersControllerTests()
    {
        _controller = new OrdersController(Context);
    }

    private static PlaceOrderRequestDto ValidCheckoutRequest() => new()
    {
        DeliveryAddress = "123 MG Road, Bengaluru 560001"
    };

    private async Task<Cart> SeedCartWithItemsAsync(int userId, params (Product product, int quantity)[] items)
    {
        var cart = new Cart
        {
            UserId = userId,
            CreatedAt = DateTime.UtcNow,
            CartItems = items.Select(x => new CartItem
            {
                ProductId = x.product.ProductId,
                Quantity = x.quantity
            }).ToList()
        };

        Context.Carts.Add(cart);
        await Context.SaveChangesAsync();
        return cart;
    }

    [Fact]
    public async Task PlaceOrder_WithoutUserClaim_ShouldReturnUnauthorized()
    {
        SetUser(_controller, null);

        var result = await _controller.PlaceOrder(ValidCheckoutRequest());

        Assert.IsType<UnauthorizedResult>(result.Result);
    }

    [Fact]
    public async Task PlaceOrder_EmptyOrMissingCart_ShouldReturnBadRequest()
    {
        var user = await SeedUserAsync();
        SetUser(_controller, user.UserId);

        var result = await _controller.PlaceOrder(ValidCheckoutRequest());

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("Your cart is empty.", badRequest.Value);
    }

    [Fact]
    public async Task PlaceOrder_MissingInventory_ShouldReturnConflict()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Unconfigured Product", 500m, stockQuantity: null);
        await SeedCartWithItemsAsync(user.UserId, (product, 1));
        SetUser(_controller, user.UserId);

        var result = await _controller.PlaceOrder(ValidCheckoutRequest());

        var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Contains("Inventory is not configured", conflict.Value!.ToString());
        Assert.Empty(await Context.Orders.ToListAsync());
    }

    [Fact]
    public async Task PlaceOrder_InsufficientStockOnSecondItem_ShouldRollbackFirstItemDeduction()
    {
        var user = await SeedUserAsync();
        var product1 = await SeedProductAsync("Mouse", 500m, stockQuantity: 10);
        var product2 = await SeedProductAsync("Laptop", 50000m, stockQuantity: 1);
        await SeedCartWithItemsAsync(user.UserId, (product1, 2), (product2, 3));
        SetUser(_controller, user.UserId);

        var result = await _controller.PlaceOrder(ValidCheckoutRequest());

        var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Contains("Insufficient stock for Laptop", conflict.Value!.ToString());

        Context.ChangeTracker.Clear();
        var inv1 = await Context.Inventories.SingleAsync(i => i.ProductId == product1.ProductId);
        var inv2 = await Context.Inventories.SingleAsync(i => i.ProductId == product2.ProductId);
        Assert.Equal(10, inv1.StockQuantity);
        Assert.Equal(1, inv2.StockQuantity);
        Assert.Empty(await Context.Orders.ToListAsync());
        Assert.Equal(2, await Context.CartItems.CountAsync());
    }

    [Fact]
    public async Task PlaceOrder_ValidCart_ShouldCreateOrderDeductStockAndClearCart()
    {
        var user = await SeedUserAsync();
        var product1 = await SeedProductAsync("Mouse", 500m, stockQuantity: 10);
        var product2 = await SeedProductAsync("Keyboard", 1500m, stockQuantity: 5);
        await SeedCartWithItemsAsync(user.UserId, (product1, 2), (product2, 1));
        SetUser(_controller, user.UserId);

        var result = await _controller.PlaceOrder(ValidCheckoutRequest());

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        var orderDto = Assert.IsType<OrderResponseDto>(created.Value);

        Assert.Equal("Pending", orderDto.Status);
        Assert.Equal("123 MG Road, Bengaluru 560001", orderDto.DeliveryAddress);
        Assert.Equal(2500m, orderDto.TotalAmount);
        Assert.Equal(2, orderDto.Items.Count);

        Context.ChangeTracker.Clear();
        Assert.Equal(8, (await Context.Inventories.SingleAsync(i => i.ProductId == product1.ProductId)).StockQuantity);
        Assert.Equal(4, (await Context.Inventories.SingleAsync(i => i.ProductId == product2.ProductId)).StockQuantity);
        Assert.Empty(await Context.CartItems.ToListAsync());
    }

    [Fact]
    public async Task GetMyOrders_ShouldReturnOnlyCurrentUsersOrdersInDescendingDateOrder()
    {
        var user1 = await SeedUserAsync("user1@example.com");
        var user2 = await SeedUserAsync("user2@example.com");
        var product = await SeedProductAsync("Speaker", 2000m, stockQuantity: 10);

        Context.Orders.AddRange(
            new Order
            {
                UserId = user1.UserId,
                OrderDate = DateTime.UtcNow.AddDays(-2),
                TotalAmount = 2000m,
                Status = "Pending",
                OrderItems = new List<OrderItem>
                {
                    new() { ProductId = product.ProductId, Quantity = 1, UnitPrice = 2000m }
                }
            },
            new Order
            {
                UserId = user1.UserId,
                OrderDate = DateTime.UtcNow,
                TotalAmount = 4000m,
                Status = "Pending",
                OrderItems = new List<OrderItem>
                {
                    new() { ProductId = product.ProductId, Quantity = 2, UnitPrice = 2000m }
                }
            },
            new Order
            {
                UserId = user2.UserId,
                OrderDate = DateTime.UtcNow,
                TotalAmount = 2000m,
                Status = "Pending"
            });
        await Context.SaveChangesAsync();

        SetUser(_controller, user1.UserId);

        var result = await _controller.GetMyOrders();

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var orders = Assert.IsType<IEnumerable<OrderListItemDto>>(okResult.Value, exactMatch: false).ToList();

        Assert.Equal(2, orders.Count);
        Assert.Equal(4000m, orders[0].TotalAmount);
        Assert.Equal(2000m, orders[1].TotalAmount);
    }

    [Fact]
    public async Task GetOrderById_AnotherUsersOrder_ShouldReturnNotFound()
    {
        var owner = await SeedUserAsync("owner@example.com");
        var other = await SeedUserAsync("other@example.com");

        var order = new Order
        {
            UserId = owner.UserId,
            OrderDate = DateTime.UtcNow,
            TotalAmount = 1000m,
            Status = "Pending"
        };
        Context.Orders.Add(order);
        await Context.SaveChangesAsync();

        SetUser(_controller, other.UserId);
        var result = await _controller.GetOrderById(order.OrderId);

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.Equal("Order not found.", notFound.Value);
    }

    [Fact]
    public async Task GetOrderById_ValidOrder_ShouldReturnOrderWithItems()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Desk", 8000m, stockQuantity: 5);
        await SeedCartWithItemsAsync(user.UserId, (product, 1));
        SetUser(_controller, user.UserId);

        var placeResult = await _controller.PlaceOrder(ValidCheckoutRequest());
        var orderId = Assert.IsType<OrderResponseDto>(Assert.IsType<CreatedAtActionResult>(placeResult.Result).Value).OrderId;

        var result = await _controller.GetOrderById(orderId);

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var orderDto = Assert.IsType<OrderResponseDto>(okResult.Value);
        Assert.Equal(orderId, orderDto.OrderId);
        Assert.Single(orderDto.Items);
        Assert.Equal("Desk", orderDto.Items[0].ProductName);
    }

    [Fact]
    public async Task CancelOrder_WithoutUserClaim_ShouldReturnUnauthorized()
    {
        SetUser(_controller, null);

        var result = await _controller.CancelOrder(1);

        Assert.IsType<UnauthorizedResult>(result.Result);
    }

    [Fact]
    public async Task CancelOrder_MissingOrOtherUsersOrder_ShouldReturnNotFound()
    {
        var owner = await SeedUserAsync("owner2@example.com");
        var other = await SeedUserAsync("other2@example.com");
        var order = new Order
        {
            UserId = owner.UserId,
            OrderDate = DateTime.UtcNow,
            TotalAmount = 500m,
            Status = "Pending"
        };
        Context.Orders.Add(order);
        await Context.SaveChangesAsync();

        SetUser(_controller, other.UserId);
        var result = await _controller.CancelOrder(order.OrderId);

        Assert.IsType<NotFoundObjectResult>(result.Result);
    }

    [Fact]
    public async Task CancelOrder_AlreadyCancelled_ShouldReturnBadRequest()
    {
        var user = await SeedUserAsync();
        var order = new Order
        {
            UserId = user.UserId,
            OrderDate = DateTime.UtcNow,
            TotalAmount = 500m,
            Status = "Cancelled"
        };
        Context.Orders.Add(order);
        await Context.SaveChangesAsync();

        SetUser(_controller, user.UserId);
        var result = await _controller.CancelOrder(order.OrderId);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("Only pending orders can be cancelled.", badRequest.Value);
    }

    [Fact]
    public async Task CancelOrder_PendingOrder_ShouldCancelAndRestoreStock()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Chair", 4500m, stockQuantity: 10);
        await SeedCartWithItemsAsync(user.UserId, (product, 3));
        SetUser(_controller, user.UserId);

        var placeResult = await _controller.PlaceOrder(ValidCheckoutRequest());
        var orderId = Assert.IsType<OrderResponseDto>(Assert.IsType<CreatedAtActionResult>(placeResult.Result).Value).OrderId;

        Assert.Equal(7, (await Context.Inventories.AsNoTracking().SingleAsync(i => i.ProductId == product.ProductId)).StockQuantity);

        var cancelResult = await _controller.CancelOrder(orderId);

        var okResult = Assert.IsType<OkObjectResult>(cancelResult.Result);
        var cancelDto = Assert.IsType<CancelOrderResponseDto>(okResult.Value);
        Assert.Equal("Cancelled", cancelDto.Status);

        Context.ChangeTracker.Clear();
        Assert.Equal("Cancelled", (await Context.Orders.SingleAsync(o => o.OrderId == orderId)).Status);
        Assert.Equal(10, (await Context.Inventories.SingleAsync(i => i.ProductId == product.ProductId)).StockQuantity);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Short")]
    public async Task PlaceOrder_InvalidDeliveryAddress_ShouldReturnBadRequest(string address)
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Mouse", 500m, stockQuantity: 5);
        await SeedCartWithItemsAsync(user.UserId, (product, 1));
        SetUser(_controller, user.UserId);

        var result = await _controller.PlaceOrder(new PlaceOrderRequestDto
        {
            DeliveryAddress = address
        });

        Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Empty(await Context.Orders.ToListAsync());
        Assert.Single(await Context.CartItems.ToListAsync());
    }

    [Fact]
    public async Task PlaceOrder_InactiveProductInCart_ShouldReturnBadRequest()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Discontinued Dock", 1500m, stockQuantity: 5);
        await SeedCartWithItemsAsync(user.UserId, (product, 1));
        product.IsActive = false;
        await Context.SaveChangesAsync();
        SetUser(_controller, user.UserId);

        var result = await _controller.PlaceOrder(ValidCheckoutRequest());

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Contains("currently unavailable", badRequest.Value!.ToString());
        Assert.Equal(5, (await Context.Inventories.AsNoTracking().SingleAsync(i => i.ProductId == product.ProductId)).StockQuantity);
    }

    [Fact]
    public async Task PlaceOrder_ShouldPreserveHistoricalUnitPriceWhenProductPriceLaterChanges()
    {
        var user = await SeedUserAsync();
        var product = await SeedProductAsync("Wireless Mouse", 599m, stockQuantity: 10);
        await SeedCartWithItemsAsync(user.UserId, (product, 2));
        SetUser(_controller, user.UserId);

        var placeResult = await _controller.PlaceOrder(ValidCheckoutRequest());
        var createdOrder = Assert.IsType<OrderResponseDto>(Assert.IsType<CreatedAtActionResult>(placeResult.Result).Value);

        // Simulate later Admin product price change from 599 to 699
        product.Price = 699m;
        await Context.SaveChangesAsync();
        Context.ChangeTracker.Clear();

        var fetchedResult = await _controller.GetOrderById(createdOrder.OrderId);
        var fetchedOrder = Assert.IsType<OrderResponseDto>(Assert.IsType<OkObjectResult>(fetchedResult.Result).Value);

        var item = Assert.Single(fetchedOrder.Items);
        Assert.Equal(599m, item.UnitPrice);
        Assert.Equal(1198m, item.Subtotal);
        Assert.Equal(1198m, fetchedOrder.TotalAmount);
        Assert.Equal("123 MG Road, Bengaluru 560001", fetchedOrder.DeliveryAddress);
    }

    [Fact]
    public async Task PlaceOrder_WhenSaveOrderFailsInsideTransaction_ShouldRollbackStockDeductionAndKeepCart()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        connection.Open();

        var options = new DbContextOptionsBuilder<ECommerceDbContext>()
            .UseSqlite(connection)
            .Options;

        await using var failingContext = new FailingOrderSaveDbContext(options);
        await failingContext.Database.EnsureCreatedAsync();

        var role = new Role { RoleName = "Customer" };
        failingContext.Roles.Add(role);
        await failingContext.SaveChangesAsync();

        var user = new User
        {
            FullName = "Rollback Tester",
            Email = "rollback@example.com",
            PasswordHash = "hashed",
            RoleId = role.RoleId,
            CreatedAt = DateTime.UtcNow
        };
        var category = new Category { CategoryName = "Peripherals", IsActive = true };
        failingContext.Users.Add(user);
        failingContext.Categories.Add(category);
        await failingContext.SaveChangesAsync();

        var product = new Product
        {
            ProductName = "SSD Drive",
            Price = 3000m,
            CategoryId = category.CategoryId,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };
        failingContext.Products.Add(product);
        await failingContext.SaveChangesAsync();

        failingContext.Inventories.Add(new Inventory
        {
            ProductId = product.ProductId,
            StockQuantity = 10,
            LastUpdated = DateTime.UtcNow
        });
        failingContext.Carts.Add(new Cart
        {
            UserId = user.UserId,
            CreatedAt = DateTime.UtcNow,
            CartItems = new List<CartItem>
            {
                new() { ProductId = product.ProductId, Quantity = 2 }
            }
        });
        await failingContext.SaveChangesAsync();

        failingContext.ThrowOnOrderSave = true;
        var controller = new OrdersController(failingContext);
        SetUser(controller, user.UserId);

        await Assert.ThrowsAsync<DbUpdateException>(() => controller.PlaceOrder(ValidCheckoutRequest()));

        failingContext.ThrowOnOrderSave = false;
        failingContext.ChangeTracker.Clear();

        var inventoryAfter = await failingContext.Inventories.AsNoTracking().SingleAsync(i => i.ProductId == product.ProductId);
        Assert.Equal(10, inventoryAfter.StockQuantity);
        Assert.Empty(await failingContext.Orders.ToListAsync());
        Assert.Empty(await failingContext.OrderItems.ToListAsync());
        Assert.Single(await failingContext.CartItems.ToListAsync());
    }

    [Fact]
    public async Task CancelOrder_CompletedOrder_ShouldReturnBadRequest()
    {
        var user = await SeedUserAsync();
        var order = new Order
        {
            UserId = user.UserId,
            OrderDate = DateTime.UtcNow,
            TotalAmount = 1500m,
            Status = "Completed",
            DeliveryAddress = "123 MG Road, Bengaluru"
        };
        Context.Orders.Add(order);
        await Context.SaveChangesAsync();

        SetUser(_controller, user.UserId);
        var result = await _controller.CancelOrder(order.OrderId);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("Only pending orders can be cancelled.", badRequest.Value);
    }

    [Fact]
    public async Task CancelOrder_MissingInventoryOnSecondItem_ShouldRollbackCancellationAndFirstItemStock()
    {
        var user = await SeedUserAsync();
        var product1 = await SeedProductAsync("Monitor", 10000m, stockQuantity: 5);
        var product2 = await SeedProductAsync("Legacy Cable", 300m, stockQuantity: null);

        var order = new Order
        {
            UserId = user.UserId,
            OrderDate = DateTime.UtcNow,
            TotalAmount = 10300m,
            Status = "Pending",
            DeliveryAddress = "123 MG Road, Bengaluru",
            OrderItems = new List<OrderItem>
            {
                new() { ProductId = product1.ProductId, Quantity = 2, UnitPrice = 10000m },
                new() { ProductId = product2.ProductId, Quantity = 1, UnitPrice = 300m }
            }
        };
        Context.Orders.Add(order);
        await Context.SaveChangesAsync();

        SetUser(_controller, user.UserId);
        var result = await _controller.CancelOrder(order.OrderId);

        Assert.IsType<ConflictObjectResult>(result.Result);

        Context.ChangeTracker.Clear();
        Assert.Equal("Pending", (await Context.Orders.SingleAsync(o => o.OrderId == order.OrderId)).Status);
        Assert.Equal(5, (await Context.Inventories.SingleAsync(i => i.ProductId == product1.ProductId)).StockQuantity);
    }

    private sealed class FailingOrderSaveDbContext : ECommerceDbContext
    {
        public bool ThrowOnOrderSave { get; set; }

        public FailingOrderSaveDbContext(DbContextOptions<ECommerceDbContext> options)
            : base(options)
        {
        }

        public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            if (ThrowOnOrderSave && ChangeTracker.Entries<Order>().Any(e => e.State == EntityState.Added))
            {
                throw new DbUpdateException("Simulated failure while persisting order.");
            }

            return base.SaveChangesAsync(cancellationToken);
        }
    }
}
