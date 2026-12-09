using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using ECommerce.API.Controllers;
using ECommerce.API.DTOs;
using ECommerce.API.DTOs.Cart;
using ECommerce.API.DTOs.Categories;
using ECommerce.API.DTOs.Inventory;
using ECommerce.API.DTOs.Products;
using ECommerce.API.Models;
using ECommerce.API.Repositories;
using ECommerce.API.Services;
using ECommerce.Tests.TestHelpers;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Tests;

public class ProductDiscoveryTests : SqliteTestBase
{
    private readonly ProductsController _controller;

    public ProductDiscoveryTests()
    {
        var productRepository = new ProductRepository(Context);
        var categoryRepository = new CategoryRepository(Context);
        var productService = new ProductService(productRepository, categoryRepository);
        _controller = new ProductsController(productService);
    }

    private async Task<(Category Electronics, Category Accessories, Category Books)> SeedCatalogAsync()
    {
        var electronics = await SeedCategoryAsync("Electronics");
        var accessories = await SeedCategoryAsync("Accessories");
        var books = await SeedCategoryAsync("Books");

        Context.Products.AddRange(
            new Product
            {
                ProductName = "Wireless Mouse",
                Description = "Ergonomic 2.4GHz optical mouse",
                Price = 599m,
                CategoryId = electronics.CategoryId,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            },
            new Product
            {
                ProductName = "Mechanical Keyboard",
                Description = "RGB tactile switches for coding",
                Price = 2499m,
                CategoryId = electronics.CategoryId,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            },
            new Product
            {
                ProductName = "Gaming Mousepad",
                Description = "Smooth desk mat for ergonomic mouse tracking",
                Price = 399m,
                CategoryId = accessories.CategoryId,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            },
            new Product
            {
                ProductName = "USB-C Hub",
                Description = "Multi-port adapter for laptops",
                Price = 1299m,
                CategoryId = accessories.CategoryId,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            },
            new Product
            {
                ProductName = "Clean Architecture Guide",
                Description = "Software engineering handbook",
                Price = 899m,
                CategoryId = books.CategoryId,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            });

        await Context.SaveChangesAsync();
        return (electronics, accessories, books);
    }

    [Fact]
    public async Task GetProducts_SearchByProductName_ShouldReturnMatchingProducts()
    {
        await SeedCatalogAsync();

        var result = await _controller.GetProducts(new ProductQueryParameters { Search = "  Mouse  " });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var paged = Assert.IsType<PagedProductResponseDto>(okResult.Value);

        Assert.Equal(2, paged.TotalCount);
        Assert.Equal(new[] { "Gaming Mousepad", "Wireless Mouse" }, paged.Items.Select(p => p.ProductName));
    }

    [Fact]
    public async Task GetProducts_SearchByDescription_ShouldReturnMatchingProducts()
    {
        await SeedCatalogAsync();

        var result = await _controller.GetProducts(new ProductQueryParameters { Search = "ergonomic" });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var paged = Assert.IsType<PagedProductResponseDto>(okResult.Value);

        Assert.Equal(2, paged.TotalCount);
        Assert.Contains(paged.Items, p => p.ProductName == "Gaming Mousepad");
        Assert.Contains(paged.Items, p => p.ProductName == "Wireless Mouse");
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task GetProducts_EmptyOrWhitespaceSearch_ShouldReturnAllProducts(string keyword)
    {
        await SeedCatalogAsync();

        var result = await _controller.GetProducts(new ProductQueryParameters { Search = keyword });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var paged = Assert.IsType<PagedProductResponseDto>(okResult.Value);

        Assert.Equal(5, paged.TotalCount);
        Assert.Equal(5, paged.Items.Count);
    }

    [Fact]
    public async Task GetProducts_NoMatchingProduct_ShouldReturnEmptyPagedResult()
    {
        await SeedCatalogAsync();

        var result = await _controller.GetProducts(new ProductQueryParameters { Search = "nonexistent-xyz" });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var paged = Assert.IsType<PagedProductResponseDto>(okResult.Value);

        Assert.Empty(paged.Items);
        Assert.Equal(0, paged.TotalCount);
        Assert.Equal(0, paged.TotalPages);
        Assert.False(paged.HasPreviousPage);
        Assert.False(paged.HasNextPage);
    }

    [Fact]
    public async Task GetProducts_CategoryFilter_ShouldReturnOnlyCategoryProducts()
    {
        var (electronics, _, _) = await SeedCatalogAsync();

        var result = await _controller.GetProducts(new ProductQueryParameters
        {
            CategoryId = electronics.CategoryId
        });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var paged = Assert.IsType<PagedProductResponseDto>(okResult.Value);

        Assert.Equal(2, paged.TotalCount);
        Assert.All(paged.Items, p => Assert.Equal("Electronics", p.CategoryName));
    }

    [Fact]
    public async Task GetProducts_MinAndMaxPriceFilters_ShouldFilterAccurately()
    {
        await SeedCatalogAsync();

        var minOnlyResult = await _controller.GetProducts(new ProductQueryParameters { MinPrice = 1000m });
        var minPaged = Assert.IsType<PagedProductResponseDto>(Assert.IsType<OkObjectResult>(minOnlyResult.Result).Value);
        Assert.Equal(new[] { "Mechanical Keyboard", "USB-C Hub" }, minPaged.Items.Select(p => p.ProductName));

        var maxOnlyResult = await _controller.GetProducts(new ProductQueryParameters { MaxPrice = 600m });
        var maxPaged = Assert.IsType<PagedProductResponseDto>(Assert.IsType<OkObjectResult>(maxOnlyResult.Result).Value);
        Assert.Equal(new[] { "Gaming Mousepad", "Wireless Mouse" }, maxPaged.Items.Select(p => p.ProductName));
    }

    [Fact]
    public async Task GetProducts_CombinedFilters_ShouldApplyAllConditions()
    {
        var (_, accessories, _) = await SeedCatalogAsync();

        var result = await _controller.GetProducts(new ProductQueryParameters
        {
            Search = "mouse",
            CategoryId = accessories.CategoryId,
            MinPrice = 300m,
            MaxPrice = 500m
        });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var paged = Assert.IsType<PagedProductResponseDto>(okResult.Value);

        var single = Assert.Single(paged.Items);
        Assert.Equal("Gaming Mousepad", single.ProductName);
    }

    [Theory]
    [InlineData("name", "asc", new[] { "Clean Architecture Guide", "Gaming Mousepad", "Mechanical Keyboard", "USB-C Hub", "Wireless Mouse" })]
    [InlineData("name", "desc", new[] { "Wireless Mouse", "USB-C Hub", "Mechanical Keyboard", "Gaming Mousepad", "Clean Architecture Guide" })]
    [InlineData("price", "asc", new[] { "Gaming Mousepad", "Wireless Mouse", "Clean Architecture Guide", "USB-C Hub", "Mechanical Keyboard" })]
    [InlineData("price", "desc", new[] { "Mechanical Keyboard", "USB-C Hub", "Clean Architecture Guide", "Wireless Mouse", "Gaming Mousepad" })]
    public async Task GetProducts_Sorting_ShouldOrderDeterministically(
        string sortBy,
        string sortOrder,
        string[] expectedOrder)
    {
        await SeedCatalogAsync();

        var result = await _controller.GetProducts(new ProductQueryParameters
        {
            SortBy = sortBy,
            SortOrder = sortOrder
        });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var paged = Assert.IsType<PagedProductResponseDto>(okResult.Value);

        Assert.Equal(expectedOrder, paged.Items.Select(p => p.ProductName));
    }

    [Fact]
    public async Task GetProducts_Pagination_ShouldReturnExpectedMetadataAndSlices()
    {
        await SeedCatalogAsync();

        var page1Result = await _controller.GetProducts(new ProductQueryParameters
        {
            SortBy = "price",
            SortOrder = "asc",
            PageNumber = 1,
            PageSize = 2
        });
        var page1 = Assert.IsType<PagedProductResponseDto>(Assert.IsType<OkObjectResult>(page1Result.Result).Value);

        Assert.Equal(5, page1.TotalCount);
        Assert.Equal(3, page1.TotalPages);
        Assert.Equal(1, page1.CurrentPage);
        Assert.Equal(2, page1.PageSize);
        Assert.False(page1.HasPreviousPage);
        Assert.True(page1.HasNextPage);
        Assert.Equal(new[] { "Gaming Mousepad", "Wireless Mouse" }, page1.Items.Select(p => p.ProductName));

        var page2Result = await _controller.GetProducts(new ProductQueryParameters
        {
            SortBy = "price",
            SortOrder = "asc",
            PageNumber = 2,
            PageSize = 2
        });
        var page2 = Assert.IsType<PagedProductResponseDto>(Assert.IsType<OkObjectResult>(page2Result.Result).Value);

        Assert.True(page2.HasPreviousPage);
        Assert.True(page2.HasNextPage);
        Assert.Equal(new[] { "Clean Architecture Guide", "USB-C Hub" }, page2.Items.Select(p => p.ProductName));

        var outOfRangePageResult = await _controller.GetProducts(new ProductQueryParameters
        {
            PageNumber = 4,
            PageSize = 2
        });
        var emptyPage = Assert.IsType<PagedProductResponseDto>(Assert.IsType<OkObjectResult>(outOfRangePageResult.Result).Value);

        Assert.Empty(emptyPage.Items);
        Assert.Equal(5, emptyPage.TotalCount);
        Assert.Equal(3, emptyPage.TotalPages);
        Assert.True(emptyPage.HasPreviousPage);
        Assert.False(emptyPage.HasNextPage);
    }

    [Theory]
    [InlineData(0, 10, null, null, null, null, null)]
    [InlineData(1, 0, null, null, null, null, null)]
    [InlineData(1, 51, null, null, null, null, null)]
    [InlineData(1, 10, 0, null, null, null, null)]
    [InlineData(1, 10, null, -1.0, null, null, null)]
    [InlineData(1, 10, null, null, -5.0, null, null)]
    [InlineData(1, 10, null, 500.0, 100.0, null, null)]
    [InlineData(1, 10, null, null, null, "rating", "asc")]
    [InlineData(1, 10, null, null, null, "price", "up")]
    public async Task GetProducts_InvalidQueryParameters_ShouldReturnBadRequest(
        int pageNumber,
        int pageSize,
        int? categoryId,
        double? minPrice,
        double? maxPrice,
        string? sortBy,
        string? sortOrder)
    {
        var result = await _controller.GetProducts(new ProductQueryParameters
        {
            PageNumber = pageNumber,
            PageSize = pageSize,
            CategoryId = categoryId,
            MinPrice = minPrice.HasValue ? (decimal)minPrice.Value : null,
            MaxPrice = maxPrice.HasValue ? (decimal)maxPrice.Value : null,
            SortBy = sortBy ?? "name",
            SortOrder = sortOrder ?? "asc"
        });

        Assert.IsType<BadRequestObjectResult>(result.Result);
    }
}

public class ProductDiscoveryIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public ProductDiscoveryIntegrationTests(CustomWebApplicationFactory factory)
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
            FullName = "Discovery Customer",
            Email = $"disc_{Guid.NewGuid():N}@example.com",
            Password = "Password@123"
        });
        response.EnsureSuccessStatusCode();
        var auth = await response.Content.ReadFromJsonAsync<AuthResponseDto>();
        return auth!.Token;
    }

    [Fact]
    public async Task HttpPipeline_ProductDiscoveryAndCartOwnership_ShouldEnforceFiltersAndUserIsolation()
    {
        using var adminClient = _factory.CreateClient();
        adminClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await LoginAdminAsync(adminClient));

        var uniqueTag = Guid.NewGuid().ToString("N")[..6];
        var catResp = await adminClient.PostAsJsonAsync("/api/categories", new CreateCategoryDto
        {
            CategoryName = $"DiscCat_{uniqueTag}",
            Description = "Discovery category",
            IsActive = true
        });
        catResp.EnsureSuccessStatusCode();
        var category = await catResp.Content.ReadFromJsonAsync<CategoryResponseDto>();

        var p1Resp = await adminClient.PostAsJsonAsync("/api/products", new CreateProductDto
        {
            ProductName = $"Pro Mouse {uniqueTag}",
            Description = "Wireless sensor",
            Price = 799m,
            CategoryId = category!.CategoryId,
            IsActive = true
        });
        p1Resp.EnsureSuccessStatusCode();
        var p1 = await p1Resp.Content.ReadFromJsonAsync<ProductResponseDto>();

        await adminClient.PostAsJsonAsync("/api/inventory", new CreateInventoryDto
        {
            ProductId = p1!.ProductId,
            StockQuantity = 3
        });

        await adminClient.PostAsJsonAsync("/api/products", new CreateProductDto
        {
            ProductName = $"Pro Keyboard {uniqueTag}",
            Description = "Mechanical keys",
            Price = 1999m,
            CategoryId = category.CategoryId,
            IsActive = true
        });

        using var customer1 = _factory.CreateClient();
        customer1.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await RegisterCustomerAsync(customer1));

        using var customer2 = _factory.CreateClient();
        customer2.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await RegisterCustomerAsync(customer2));

        // Search + category + min/max price + sorting + pagination over real HTTP middleware
        var queryResp = await customer1.GetAsync(
            $"/api/products?search={uniqueTag}&categoryId={category.CategoryId}&minPrice=500&maxPrice=2500&sortBy=price&sortOrder=desc&pageNumber=1&pageSize=1");
        Assert.Equal(HttpStatusCode.OK, queryResp.StatusCode);

        var paged = await queryResp.Content.ReadFromJsonAsync<PagedProductResponseDto>();
        Assert.NotNull(paged);
        Assert.Equal(2, paged.TotalCount);
        Assert.Equal(2, paged.TotalPages);
        Assert.True(paged.HasNextPage);
        Assert.False(paged.HasPreviousPage);
        Assert.Equal($"Pro Keyboard {uniqueTag}", Assert.Single(paged.Items).ProductName);

        // Invalid range returns 400 Bad Request
        var badRangeResp = await customer1.GetAsync("/api/products?minPrice=1000&maxPrice=200");
        Assert.Equal(HttpStatusCode.BadRequest, badRangeResp.StatusCode);

        // Customer1 adds item; Customer2 cannot mutate Customer1's cart item
        var addResp = await customer1.PostAsJsonAsync("/api/cart/items", new AddCartItemDto
        {
            ProductId = p1.ProductId,
            Quantity = 2
        });
        Assert.Equal(HttpStatusCode.OK, addResp.StatusCode);
        var cart1 = await addResp.Content.ReadFromJsonAsync<CartResponseDto>();
        var cartItemId = Assert.Single(cart1!.Items).CartItemId;

        var otherUpdateResp = await customer2.PutAsJsonAsync(
            $"/api/cart/items/{cartItemId}",
            new UpdateCartItemDto { Quantity = 1 });
        Assert.Equal(HttpStatusCode.NotFound, otherUpdateResp.StatusCode);
    }
}
