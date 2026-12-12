using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using ECommerce.API.Data;
using ECommerce.API.DTOs;
using ECommerce.API.DTOs.Cart;
using ECommerce.API.DTOs.Categories;
using ECommerce.API.DTOs.Inventory;
using ECommerce.API.DTOs.Orders;
using ECommerce.API.DTOs.Payments;
using ECommerce.API.DTOs.Products;
using ECommerce.API.Models;
using ECommerce.API.Services.Interfaces;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;
using Moq;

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

    [Fact]
    public async Task JwtMiddleware_ExpiredTamperedAndMalformedTokens_ShouldReturnUnauthorized()
    {
        var handler = new JwtSecurityTokenHandler();
        var validKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(CustomWebApplicationFactory.TestJwtKey));
        var wrongKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("WrongSigningKey_MustFailValidation_2026!"));
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "999"),
            new Claim(ClaimTypes.Email, "expired@test.com"),
            new Claim(ClaimTypes.Role, "Customer")
        };

        var expiredToken = handler.WriteToken(new JwtSecurityToken(
            issuer: "ECommerce.API.Test",
            audience: "ECommerce.Client.Test",
            claims: claims,
            notBefore: DateTime.UtcNow.AddMinutes(-15),
            expires: DateTime.UtcNow.AddMinutes(-5),
            signingCredentials: new SigningCredentials(validKey, SecurityAlgorithms.HmacSha256)));

        var tamperedToken = handler.WriteToken(new JwtSecurityToken(
            issuer: "ECommerce.API.Test",
            audience: "ECommerce.Client.Test",
            claims: claims,
            notBefore: DateTime.UtcNow.AddMinutes(-1),
            expires: DateTime.UtcNow.AddMinutes(30),
            signingCredentials: new SigningCredentials(wrongKey, SecurityAlgorithms.HmacSha256)));

        using var client = _factory.CreateClient();

        foreach (var badToken in new[] { expiredToken, tamperedToken, "not.a.valid.jwt" })
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", badToken);
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/orders")).StatusCode);
        }
    }

    [Fact]
    public async Task AuthLogin_WrongPasswordAndInactiveAccount_ShouldReturnUnauthorizedAndForbidden()
    {
        var email = $"inactive_{Guid.NewGuid():N}@example.com";
        using var client = _factory.CreateClient();

        var regResp = await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto
        {
            FullName = "Day7 Lock Test",
            Email = email,
            Password = "Password@123"
        });
        regResp.EnsureSuccessStatusCode();

        var badPassResp = await client.PostAsJsonAsync("/api/auth/login", new LoginRequestDto
        {
            Email = email,
            Password = "WrongPassword@999"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, badPassResp.StatusCode);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ECommerceDbContext>();
            var user = await db.Users.SingleAsync(u => u.Email == email);
            user.AccountStatus = "Inactive";
            await db.SaveChangesAsync();
        }

        var inactiveResp = await client.PostAsJsonAsync("/api/auth/login", new LoginRequestDto
        {
            Email = email,
            Password = "Password@123"
        });
        Assert.Equal(HttpStatusCode.Forbidden, inactiveResp.StatusCode);
    }

    [Fact]
    public async Task Checkout_InsufficientStockDuplicatePaymentAndCrossUserAccess_ShouldEnforceBusinessRules()
    {
        using var adminClient = _factory.CreateClient();
        adminClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await LoginAsAsync(adminClient, "admin@test.com", "Admin@12345"));

        var catResp = await adminClient.PostAsJsonAsync("/api/categories", new CreateCategoryDto
        {
            CategoryName = $"SecCat_{Guid.NewGuid():N}"[..24]
        });
        catResp.EnsureSuccessStatusCode();
        var cat = await catResp.Content.ReadFromJsonAsync<CategoryResponseDto>();

        var prodResp = await adminClient.PostAsJsonAsync("/api/products", new CreateProductDto
        {
            ProductName = "Day7 Mechanical Keycap",
            Price = 800m,
            CategoryId = cat!.CategoryId
        });
        prodResp.EnsureSuccessStatusCode();
        var prod = await prodResp.Content.ReadFromJsonAsync<ProductResponseDto>();

        var invResp = await adminClient.PostAsJsonAsync("/api/inventory", new CreateInventoryDto
        {
            ProductId = prod!.ProductId,
            StockQuantity = 3
        });
        invResp.EnsureSuccessStatusCode();

        using var customerAClient = _factory.CreateClient();
        customerAClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await RegisterUniqueCustomerAsync(customerAClient));

        var cartAdd = await customerAClient.PostAsJsonAsync("/api/cart/items", new AddCartItemDto
        {
            ProductId = prod.ProductId,
            Quantity = 3
        });
        cartAdd.EnsureSuccessStatusCode();

        // Admin lowers stock to 1 before Customer A checks out
        var decResp = await adminClient.PutAsJsonAsync(
            $"/api/inventory/product/{prod.ProductId}/decrease",
            new AdjustStockDto { Quantity = 2 });
        decResp.EnsureSuccessStatusCode();

        var shortageCheckout = await customerAClient.PostAsJsonAsync("/api/orders", new PlaceOrderRequestDto
        {
            DeliveryAddress = "14 Church Street, Bengaluru 560001"
        });
        Assert.Equal(HttpStatusCode.Conflict, shortageCheckout.StatusCode);

        // Adjust cart quantity to 1 and place valid order
        var cart = await customerAClient.GetFromJsonAsync<CartResponseDto>("/api/cart");
        var cartItemId = cart!.Items.Single(i => i.ProductId == prod.ProductId).CartItemId;
        var updCart = await customerAClient.PutAsJsonAsync($"/api/cart/items/{cartItemId}", new UpdateCartItemDto { Quantity = 1 });
        updCart.EnsureSuccessStatusCode();

        var validOrderResp = await customerAClient.PostAsJsonAsync("/api/orders", new PlaceOrderRequestDto
        {
            DeliveryAddress = "14 Church Street, Bengaluru 560001"
        });
        Assert.Equal(HttpStatusCode.Created, validOrderResp.StatusCode);
        var order = await validOrderResp.Content.ReadFromJsonAsync<OrderResponseDto>();

        // Duplicate payment blocked with 409 Conflict
        var pay1 = await customerAClient.PostAsJsonAsync("/api/payments", new CreatePaymentDto
        {
            OrderId = order!.OrderId,
            PaymentMethod = "UPI"
        });
        Assert.Equal(HttpStatusCode.Created, pay1.StatusCode);

        var payDup = await customerAClient.PostAsJsonAsync("/api/payments", new CreatePaymentDto
        {
            OrderId = order.OrderId,
            PaymentMethod = "Card"
        });
        Assert.Equal(HttpStatusCode.Conflict, payDup.StatusCode);

        // Customer B cannot view, cancel, or pay for Customer A's order
        using var customerBClient = _factory.CreateClient();
        customerBClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await RegisterUniqueCustomerAsync(customerBClient));

        Assert.Equal(HttpStatusCode.NotFound, (await customerBClient.GetAsync($"/api/orders/{order.OrderId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await customerBClient.PutAsync($"/api/orders/{order.OrderId}/cancel", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await customerBClient.PostAsJsonAsync("/api/payments", new CreatePaymentDto { OrderId = order.OrderId, PaymentMethod = "UPI" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await customerBClient.GetAsync($"/api/payments/order/{order.OrderId}")).StatusCode);
    }

    [Fact]
    public async Task GlobalExceptionHandler_UnhandledException_ShouldReturnProblemDetailsWithoutLeakingInternals()
    {
        using var throwingFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IAuthService>();
                var authMock = new Mock<IAuthService>();
                authMock
                    .Setup(s => s.LoginAsync(It.IsAny<LoginRequestDto>()))
                    .ThrowsAsync(new InvalidOperationException("Simulated sensitive DB connection detail"));
                services.AddScoped(_ => authMock.Object);
            });
        });

        using var client = throwingFactory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/login", new LoginRequestDto
        {
            Email = "any@test.com",
            Password = "Password@123"
        });

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var body = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("Simulated sensitive DB connection detail", body);
        Assert.DoesNotContain("InvalidOperationException", body);

        using var doc = JsonDocument.Parse(body);
        Assert.Equal(500, doc.RootElement.GetProperty("status").GetInt32());
        Assert.True(doc.RootElement.TryGetProperty("traceId", out var traceId));
        Assert.False(string.IsNullOrWhiteSpace(traceId.GetString()));
    }
}
