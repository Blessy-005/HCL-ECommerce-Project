using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using ECommerce.API.DTOs;
using ECommerce.API.DTOs.Categories;
using ECommerce.API.DTOs.Products;

namespace ECommerce.Tests;

public class RoleAuthorizationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public RoleAuthorizationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static async Task<string> LoginAdminAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/auth/login", new LoginRequestDto
        {
            Email = "admin@test.com",
            Password = "Admin@12345"
        });
        response.EnsureSuccessStatusCode();
        var auth = await response.Content.ReadFromJsonAsync<AuthResponseDto>();
        return auth!.Token;
    }

    private static async Task<string> RegisterCustomerAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto
        {
            FullName = "Auth Role Customer",
            Email = $"role_{Guid.NewGuid():N}@example.com",
            Password = "Password@123"
        });
        response.EnsureSuccessStatusCode();
        var auth = await response.Content.ReadFromJsonAsync<AuthResponseDto>();
        return auth!.Token;
    }

    [Fact]
    public async Task Admin_CanCreateUpdateAndDeleteCategoriesAndProducts()
    {
        using var adminClient = _factory.CreateClient();
        var token = await LoginAdminAsync(adminClient);
        adminClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var createCat = await adminClient.PostAsJsonAsync("/api/categories", new CreateCategoryDto
        {
            CategoryName = $"AdminCat_{Guid.NewGuid():N}"[..24],
            Description = "Admin created",
            IsActive = true
        });
        Assert.Equal(HttpStatusCode.Created, createCat.StatusCode);
        var category = await createCat.Content.ReadFromJsonAsync<CategoryResponseDto>();

        var updateCat = await adminClient.PutAsJsonAsync($"/api/categories/{category!.CategoryId}", new UpdateCategoryDto
        {
            CategoryName = $"AdminCatUpd_{Guid.NewGuid():N}"[..24],
            Description = "Updated",
            IsActive = true
        });
        Assert.Equal(HttpStatusCode.NoContent, updateCat.StatusCode);

        var createProd = await adminClient.PostAsJsonAsync("/api/products", new CreateProductDto
        {
            ProductName = "Admin Managed Product",
            Description = "Desc",
            Price = 999m,
            CategoryId = category.CategoryId,
            IsActive = true
        });
        Assert.Equal(HttpStatusCode.Created, createProd.StatusCode);
        var product = await createProd.Content.ReadFromJsonAsync<ProductResponseDto>();

        var updateProd = await adminClient.PutAsJsonAsync($"/api/products/{product!.ProductId}", new UpdateProductDto
        {
            ProductName = "Admin Managed Product v2",
            Description = "Updated",
            Price = 1199m,
            CategoryId = category.CategoryId,
            IsActive = false
        });
        Assert.Equal(HttpStatusCode.NoContent, updateProd.StatusCode);

        var deleteProd = await adminClient.DeleteAsync($"/api/products/{product.ProductId}");
        Assert.Equal(HttpStatusCode.NoContent, deleteProd.StatusCode);

        var deleteCat = await adminClient.DeleteAsync($"/api/categories/{category.CategoryId}");
        Assert.Equal(HttpStatusCode.NoContent, deleteCat.StatusCode);
    }

    [Fact]
    public async Task Customer_CannotWriteCategoriesOrProducts_ButCanReadThem()
    {
        using var customerClient = _factory.CreateClient();
        var token = await RegisterCustomerAsync(customerClient);
        customerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // Customer CAN read categories, products, and /api/auth/me
        Assert.Equal(HttpStatusCode.OK, (await customerClient.GetAsync("/api/categories")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await customerClient.GetAsync("/api/products")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await customerClient.GetAsync("/api/auth/me")).StatusCode);

        // Customer CANNOT write categories (POST/PUT/DELETE) -> 403 Forbidden
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PostAsJsonAsync("/api/categories", new CreateCategoryDto { CategoryName = "ForbiddenCat" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PutAsJsonAsync("/api/categories/1", new UpdateCategoryDto { CategoryName = "ForbiddenCat" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.DeleteAsync("/api/categories/1")).StatusCode);

        // Customer CANNOT write products (POST/PUT/DELETE) -> 403 Forbidden
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PostAsJsonAsync("/api/products", new CreateProductDto { ProductName = "ForbiddenProd", Price = 100m, CategoryId = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PutAsJsonAsync("/api/products/1", new UpdateProductDto { ProductName = "ForbiddenProd", Price = 100m, CategoryId = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.DeleteAsync("/api/products/1")).StatusCode);
    }

    [Fact]
    public async Task UnauthenticatedRequests_ToProtectedAndAdminEndpoints_ShouldReturnUnauthorized()
    {
        using var client = _factory.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/categories", new CreateCategoryDto { CategoryName = "NoAuth" })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/products", new CreateProductDto { ProductName = "NoAuth", Price = 10m, CategoryId = 1 })).StatusCode);
    }
}
