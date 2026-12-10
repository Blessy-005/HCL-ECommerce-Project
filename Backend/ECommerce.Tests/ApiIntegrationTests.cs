using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using ECommerce.API.Data;
using ECommerce.API.DTOs;
using ECommerce.API.DTOs.Cart;
using ECommerce.API.DTOs.Categories;
using ECommerce.API.DTOs.Inventory;
using ECommerce.API.DTOs.Orders;
using ECommerce.API.DTOs.Payments;
using ECommerce.API.DTOs.Products;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace ECommerce.Tests;

public class CustomWebApplicationFactory : WebApplicationFactory<Program>, IDisposable
{
    private readonly SqliteConnection _connection;

    public const string TestJwtKey =
        "IntegrationTestJwtSigningKey_MustBeAtLeast32BytesLong_2026!";

    public CustomWebApplicationFactory()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("Jwt:Key", TestJwtKey);
        builder.UseSetting("Jwt:Issuer", "ECommerce.API.Test");
        builder.UseSetting("Jwt:Audience", "ECommerce.Client.Test");
        builder.UseSetting("ConnectionStrings:DefaultConnection", "Data Source=:memory:");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<ECommerceDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<ECommerceDbContext>>();

            services.AddDbContext<ECommerceDbContext>(options =>
                options.UseSqlite(_connection));

            using var scope = services.BuildServiceProvider().CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ECommerceDbContext>();
            db.Database.EnsureCreated();

            if (!db.Roles.Any())
            {
                db.Roles.AddRange(
                    new Role { RoleName = "Admin" },
                    new Role { RoleName = "Customer" }
                );
                db.SaveChanges();
            }

            if (!db.Users.Any(u => u.Email == "admin@test.com"))
            {
                var adminRole = db.Roles.Single(r => r.RoleName == "Admin");
                var admin = new User
                {
                    FullName = "Test Admin",
                    Email = "admin@test.com",
                    RoleId = adminRole.RoleId,
                    CreatedAt = DateTime.UtcNow
                };
                var hasher = new PasswordHasher<User>();
                admin.PasswordHash = hasher.HashPassword(admin, "Admin@12345");
                db.Users.Add(admin);
                db.SaveChanges();
            }
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            _connection.Dispose();
        }
    }
}

public class ApiIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public ApiIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static async Task<string> LoginAsAsync(HttpClient client, string email, string password)
    {
        var response = await client.PostAsJsonAsync("/api/auth/login", new LoginRequestDto
        {
            Email = email,
            Password = password
        });
        response.EnsureSuccessStatusCode();
        var auth = await response.Content.ReadFromJsonAsync<AuthResponseDto>();
        return auth!.Token;
    }

    private static async Task<string> RegisterUniqueCustomerAsync(HttpClient client)
    {
        var email = $"cust_{Guid.NewGuid():N}@example.com";
        var response = await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto
        {
            FullName = "Integration Customer",
            Email = email,
            Password = "Password@123"
        });
        response.EnsureSuccessStatusCode();
        var auth = await response.Content.ReadFromJsonAsync<AuthResponseDto>();
        return auth!.Token;
    }

    [Fact]
    public async Task HealthDb_ShouldReturnOk()
    {
        using var client = _factory.CreateClient();

        var response = await client.GetAsync("/api/health/db");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Theory]
    [InlineData("/api/products")]
    [InlineData("/api/categories")]
    [InlineData("/api/cart")]
    [InlineData("/api/orders")]
    [InlineData("/api/inventory")]
    public async Task ProtectedEndpoints_WithoutToken_ShouldReturnUnauthorized(string url)
    {
        using var client = _factory.CreateClient();

        var response = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task CustomerToken_CallingAdminEndpoints_ShouldReturnForbidden()
    {
        using var client = _factory.CreateClient();
        var token = await RegisterUniqueCustomerAsync(client);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var categoryResponse = await client.PostAsJsonAsync("/api/categories", new CreateCategoryDto
        {
            CategoryName = "BlockedCategory"
        });
        var inventoryResponse = await client.PostAsJsonAsync("/api/inventory", new CreateInventoryDto
        {
            ProductId = 1,
            StockQuantity = 10
        });

        Assert.Equal(HttpStatusCode.Forbidden, categoryResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, inventoryResponse.StatusCode);
    }

    [Fact]
    public async Task EndToEnd_AdminSetupAndCustomerCheckoutFlow_ShouldEnforceBusinessRules()
    {
        using var adminClient = _factory.CreateClient();
        var adminToken = await LoginAsAsync(adminClient, "admin@test.com", "Admin@12345");
        adminClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        var catResp = await adminClient.PostAsJsonAsync("/api/categories", new CreateCategoryDto
        {
            CategoryName = $"Hardware_{Guid.NewGuid():N}"[..24],
            Description = "PC Hardware"
        });
        Assert.Equal(HttpStatusCode.Created, catResp.StatusCode);
        var category = await catResp.Content.ReadFromJsonAsync<CategoryResponseDto>();

        var prodResp = await adminClient.PostAsJsonAsync("/api/products", new CreateProductDto
        {
            ProductName = "NVMe SSD 1TB",
            Description = "Fast SSD",
            Price = 5500m,
            CategoryId = category!.CategoryId
        });
        Assert.Equal(HttpStatusCode.Created, prodResp.StatusCode);
        var product = await prodResp.Content.ReadFromJsonAsync<ProductResponseDto>();

        var invResp = await adminClient.PostAsJsonAsync("/api/inventory", new CreateInventoryDto
        {
            ProductId = product!.ProductId,
            StockQuantity = 5
        });
        Assert.Equal(HttpStatusCode.Created, invResp.StatusCode);

        using var customerClient = _factory.CreateClient();
        var customerToken = await RegisterUniqueCustomerAsync(customerClient);
        customerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", customerToken);

        // Add to cart
        var addCartResp = await customerClient.PostAsJsonAsync("/api/cart/items", new AddCartItemDto
        {
            ProductId = product.ProductId,
            Quantity = 2
        });
        Assert.Equal(HttpStatusCode.OK, addCartResp.StatusCode);

        // Place order
        var orderResp = await customerClient.PostAsJsonAsync("/api/orders", new PlaceOrderRequestDto
        {
            DeliveryAddress = "123 MG Road, Bengaluru 560001"
        });
        Assert.Equal(HttpStatusCode.Created, orderResp.StatusCode);
        var order = await orderResp.Content.ReadFromJsonAsync<OrderResponseDto>();
        Assert.Equal(11000m, order!.TotalAmount);
        Assert.Equal("Pending", order.Status);

        // Verify invalid payment method fails DTO validation (400)
        var invalidPayResp = await customerClient.PostAsJsonAsync("/api/payments", new CreatePaymentDto
        {
            OrderId = order.OrderId,
            PaymentMethod = "Crypto"
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidPayResp.StatusCode);

        // Create valid payment
        var payResp = await customerClient.PostAsJsonAsync("/api/payments", new CreatePaymentDto
        {
            OrderId = order.OrderId,
            PaymentMethod = "UPI"
        });
        Assert.Equal(HttpStatusCode.Created, payResp.StatusCode);
        var payment = await payResp.Content.ReadFromJsonAsync<PaymentResponseDto>();
        Assert.Equal(11000m, payment!.Amount);
        Assert.Equal("Pending", payment.PaymentStatus);

        // Duplicate payment should return 409 Conflict
        var dupPayResp = await customerClient.PostAsJsonAsync("/api/payments", new CreatePaymentDto
        {
            OrderId = order.OrderId,
            PaymentMethod = "Card"
        });
        Assert.Equal(HttpStatusCode.Conflict, dupPayResp.StatusCode);

        // Verify inventory deducted from 5 to 3
        var checkInv = await customerClient.GetFromJsonAsync<InventoryResponseDto>(
            $"/api/inventory/product/{product.ProductId}");
        Assert.Equal(3, checkInv!.StockQuantity);
    }

    [Fact]
    public async Task EndToEnd_OrderCancellation_ShouldRestoreStockAndBlockPayment()
    {
        using var adminClient = _factory.CreateClient();
        var adminToken = await LoginAsAsync(adminClient, "admin@test.com", "Admin@12345");
        adminClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        var catResp = await adminClient.PostAsJsonAsync("/api/categories", new CreateCategoryDto
        {
            CategoryName = $"Peripherals_{Guid.NewGuid():N}"[..24]
        });
        catResp.EnsureSuccessStatusCode();
        var category = await catResp.Content.ReadFromJsonAsync<CategoryResponseDto>();

        var prodResp = await adminClient.PostAsJsonAsync("/api/products", new CreateProductDto
        {
            ProductName = "Mechanical Switch Set",
            Price = 1200m,
            CategoryId = category!.CategoryId
        });
        prodResp.EnsureSuccessStatusCode();
        var product = await prodResp.Content.ReadFromJsonAsync<ProductResponseDto>();

        var invResp = await adminClient.PostAsJsonAsync("/api/inventory", new CreateInventoryDto
        {
            ProductId = product!.ProductId,
            StockQuantity = 10
        });
        invResp.EnsureSuccessStatusCode();

        using var customerClient = _factory.CreateClient();
        var customerToken = await RegisterUniqueCustomerAsync(customerClient);
        customerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", customerToken);

        var addCartResp = await customerClient.PostAsJsonAsync("/api/cart/items", new AddCartItemDto
        {
            ProductId = product.ProductId,
            Quantity = 4
        });
        addCartResp.EnsureSuccessStatusCode();

        var orderResp = await customerClient.PostAsJsonAsync("/api/orders", new PlaceOrderRequestDto
        {
            DeliveryAddress = "45 Residency Road, Bengaluru 560025"
        });
        Assert.Equal(HttpStatusCode.Created, orderResp.StatusCode);
        var order = await orderResp.Content.ReadFromJsonAsync<OrderResponseDto>();

        var cancelResp = await customerClient.PutAsync($"/api/orders/{order!.OrderId}/cancel", null);
        Assert.Equal(HttpStatusCode.OK, cancelResp.StatusCode);
        var cancelDto = await cancelResp.Content.ReadFromJsonAsync<CancelOrderResponseDto>();
        Assert.Equal("Cancelled", cancelDto!.Status);

        var payResp = await customerClient.PostAsJsonAsync("/api/payments", new CreatePaymentDto
        {
            OrderId = order.OrderId,
            PaymentMethod = "Card"
        });
        Assert.Equal(HttpStatusCode.BadRequest, payResp.StatusCode);

        var checkInv = await customerClient.GetFromJsonAsync<InventoryResponseDto>(
            $"/api/inventory/product/{product.ProductId}");
        Assert.Equal(10, checkInv!.StockQuantity);
    }

    [Fact]
    public async Task Cors_AllowedOrigin_ShouldReturnAllowOriginHeader()
    {
        using var client = _factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/health/db");
        request.Headers.Add("Origin", "http://localhost:4200");

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.TryGetValues("Access-Control-Allow-Origin", out var values));
        Assert.Contains("http://localhost:4200", values);
    }

    [Fact]
    public async Task EndToEnd_CheckoutDeliveryAddressPaymentCompletionAndLocking_ShouldWorkAcrossHttpPipeline()
    {
        using var adminClient = _factory.CreateClient();
        var adminToken = await LoginAsAsync(adminClient, "admin@test.com", "Admin@12345");
        adminClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        var catResp = await adminClient.PostAsJsonAsync("/api/categories", new CreateCategoryDto
        {
            CategoryName = $"CheckoutCat_{Guid.NewGuid():N}"[..24]
        });
        catResp.EnsureSuccessStatusCode();
        var category = await catResp.Content.ReadFromJsonAsync<CategoryResponseDto>();

        var prodResp = await adminClient.PostAsJsonAsync("/api/products", new CreateProductDto
        {
            ProductName = "Studio Headphones",
            Price = 2500m,
            CategoryId = category!.CategoryId
        });
        prodResp.EnsureSuccessStatusCode();
        var product = await prodResp.Content.ReadFromJsonAsync<ProductResponseDto>();

        await adminClient.PostAsJsonAsync("/api/inventory", new CreateInventoryDto
        {
            ProductId = product!.ProductId,
            StockQuantity = 6
        });

        using var customerClient = _factory.CreateClient();
        var customerToken = await RegisterUniqueCustomerAsync(customerClient);
        customerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", customerToken);

        await customerClient.PostAsJsonAsync("/api/cart/items", new AddCartItemDto
        {
            ProductId = product.ProductId,
            Quantity = 2
        });

        // Short delivery address rejected by HTTP model validation
        var badCheckoutResp = await customerClient.PostAsJsonAsync("/api/orders", new PlaceOrderRequestDto
        {
            DeliveryAddress = "Short"
        });
        Assert.Equal(HttpStatusCode.BadRequest, badCheckoutResp.StatusCode);

        // Valid checkout creates Pending order with trimmed DeliveryAddress
        var orderResp = await customerClient.PostAsJsonAsync("/api/orders", new PlaceOrderRequestDto
        {
            DeliveryAddress = "  42 Indiranagar 100ft Rd, Bengaluru 560038  "
        });
        Assert.Equal(HttpStatusCode.Created, orderResp.StatusCode);
        var order = await orderResp.Content.ReadFromJsonAsync<OrderResponseDto>();
        Assert.Equal("42 Indiranagar 100ft Rd, Bengaluru 560038", order!.DeliveryAddress);

        // Create simulated payment (Pending), then mark Completed via PUT /api/payments/{id}/status
        var payResp = await customerClient.PostAsJsonAsync("/api/payments", new CreatePaymentDto
        {
            OrderId = order.OrderId,
            PaymentMethod = "UPI"
        });
        Assert.Equal(HttpStatusCode.Created, payResp.StatusCode);
        var payment = await payResp.Content.ReadFromJsonAsync<PaymentResponseDto>();

        var completeResp = await customerClient.PutAsJsonAsync(
            $"/api/payments/{payment!.PaymentId}/status",
            new UpdatePaymentStatusDto { PaymentStatus = "Completed" });
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);
        var completedPay = await completeResp.Content.ReadFromJsonAsync<PaymentResponseDto>();
        Assert.Equal("Completed", completedPay!.PaymentStatus);

        // Order now shows Status = Completed and PaymentStatus = Completed, and cannot be cancelled
        var fetchedOrder = await customerClient.GetFromJsonAsync<OrderResponseDto>($"/api/orders/{order.OrderId}");
        Assert.Equal("Completed", fetchedOrder!.Status);
        Assert.Equal("Completed", fetchedOrder.PaymentStatus);

        var cancelCompletedResp = await customerClient.PutAsync($"/api/orders/{order.OrderId}/cancel", null);
        Assert.Equal(HttpStatusCode.BadRequest, cancelCompletedResp.StatusCode);
    }
}
