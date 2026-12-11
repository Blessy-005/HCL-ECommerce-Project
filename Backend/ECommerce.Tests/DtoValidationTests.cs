using System.ComponentModel.DataAnnotations;
using ECommerce.API.DTOs;
using ECommerce.API.DTOs.Cart;
using ECommerce.API.DTOs.Categories;
using ECommerce.API.DTOs.Inventory;
using ECommerce.API.DTOs.Payments;
using ECommerce.API.DTOs.Products;
using Xunit;

namespace ECommerce.Tests;

public class DtoValidationTests
{
    private static List<ValidationResult> Validate<T>(T model)
        where T : class
    {
        var results = new List<ValidationResult>();
        var context = new ValidationContext(model);

        Validator.TryValidateObject(model, context, results, true);

        return results;
    }

    // LOGIN DTO TESTS

    [Fact]
    public void Login_ValidData_ShouldPass()
    {
        var dto = new LoginRequestDto
        {
            Email = "customer@example.com",
            Password = "Password123"
        };

        Assert.Empty(Validate(dto));
    }

    [Theory]
    [InlineData("")]
    [InlineData("invalid-email")]
    [InlineData("customer@")]
    public void Login_InvalidEmail_ShouldFail(string email)
    {
        var dto = new LoginRequestDto
        {
            Email = email,
            Password = "Password123"
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void Login_EmptyPassword_ShouldFail()
    {
        var dto = new LoginRequestDto
        {
            Email = "customer@example.com",
            Password = ""
        };

        Assert.NotEmpty(Validate(dto));
    }

    // REGISTER DTO TESTS

    [Fact]
    public void Register_ValidData_ShouldPass()
    {
        var dto = new RegisterRequestDto
        {
            FullName = "Test Customer",
            Email = "customer@example.com",
            Password = "Password123"
        };

        Assert.Empty(Validate(dto));
    }

    [Theory]
    [InlineData("")]
    [InlineData("A")]
    public void Register_InvalidFullName_ShouldFail(string name)
    {
        var dto = new RegisterRequestDto
        {
            FullName = name,
            Email = "customer@example.com",
            Password = "Password123"
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void Register_FullNameExceeding100Characters_ShouldFail()
    {
        var dto = new RegisterRequestDto
        {
            FullName = new string('A', 101),
            Email = "customer@example.com",
            Password = "Password123"
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Theory]
    [InlineData("")]
    [InlineData("wrong-email")]
    public void Register_InvalidEmail_ShouldFail(string email)
    {
        var dto = new RegisterRequestDto
        {
            FullName = "Test Customer",
            Email = email,
            Password = "Password123"
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void Register_PasswordShorterThan8Characters_ShouldFail()
    {
        var dto = new RegisterRequestDto
        {
            FullName = "Test Customer",
            Email = "customer@example.com",
            Password = "Short7"
        };

        Assert.NotEmpty(Validate(dto));
    }

    // PRODUCT DTO TESTS

    [Fact]
    public void Product_ValidData_ShouldPass()
    {
        var dto = new ProductRequestDto
        {
            ProductName = "Wireless Mouse",
            Description = "Wireless computer mouse",
            Price = 599,
            CategoryId = 1
        };

        Assert.Empty(Validate(dto));
    }

    [Theory]
    [InlineData("")]
    [InlineData("A")]
    public void Product_InvalidName_ShouldFail(string name)
    {
        var dto = new ProductRequestDto
        {
            ProductName = name,
            Price = 599,
            CategoryId = 1
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void Product_NameExceeding150Characters_ShouldFail()
    {
        var dto = new ProductRequestDto
        {
            ProductName = new string('A', 151),
            Price = 599,
            CategoryId = 1
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Product_InvalidPrice_ShouldFail(decimal price)
    {
        var dto = new ProductRequestDto
        {
            ProductName = "Wireless Mouse",
            Price = price,
            CategoryId = 1
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void Product_ZeroCategoryId_ShouldFail()
    {
        var dto = new ProductRequestDto
        {
            ProductName = "Wireless Mouse",
            Price = 599,
            CategoryId = 0
        };

        Assert.NotEmpty(Validate(dto));
    }

    // ADD CART ITEM DTO TESTS

    [Fact]
    public void AddCartItem_ValidData_ShouldPass()
    {
        var dto = new AddCartItemDto
        {
            ProductId = 1,
            Quantity = 2
        };

        Assert.Empty(Validate(dto));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void AddCartItem_InvalidProductId_ShouldFail(int productId)
    {
        var dto = new AddCartItemDto
        {
            ProductId = productId,
            Quantity = 1
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void AddCartItem_InvalidQuantity_ShouldFail(int quantity)
    {
        var dto = new AddCartItemDto
        {
            ProductId = 1,
            Quantity = quantity
        };

        Assert.NotEmpty(Validate(dto));
    }

    // UPDATE CART ITEM DTO TESTS

    [Fact]
    public void UpdateCartItem_ValidQuantity_ShouldPass()
    {
        var dto = new UpdateCartItemDto { Quantity = 3 };

        Assert.Empty(Validate(dto));
    }

    [Fact]
    public void UpdateCartItem_ZeroQuantity_ShouldFail()
    {
        var dto = new UpdateCartItemDto { Quantity = 0 };

        Assert.NotEmpty(Validate(dto));
    }

    // CREATE INVENTORY DTO TESTS

    [Fact]
    public void CreateInventory_ValidData_ShouldPass()
    {
        var dto = new CreateInventoryDto
        {
            ProductId = 1,
            StockQuantity = 0
        };

        Assert.Empty(Validate(dto));
    }

    [Fact]
    public void CreateInventory_ZeroProductId_ShouldFail()
    {
        var dto = new CreateInventoryDto
        {
            ProductId = 0,
            StockQuantity = 10
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void CreateInventory_NegativeStock_ShouldFail()
    {
        var dto = new CreateInventoryDto
        {
            ProductId = 1,
            StockQuantity = -1
        };

        Assert.NotEmpty(Validate(dto));
    }

    // UPDATE INVENTORY DTO TESTS

    [Fact]
    public void UpdateInventory_ZeroStock_ShouldPass()
    {
        var dto = new UpdateInventoryDto { StockQuantity = 0 };

        Assert.Empty(Validate(dto));
    }

    [Fact]
    public void UpdateInventory_NegativeStock_ShouldFail()
    {
        var dto = new UpdateInventoryDto { StockQuantity = -1 };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void CreateInventory_NegativeReorderLevel_ShouldFail()
    {
        var dto = new CreateInventoryDto
        {
            ProductId = 1,
            StockQuantity = 5,
            ReorderLevel = -1
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void UpdateInventory_NegativeReorderLevel_ShouldFail()
    {
        var dto = new UpdateInventoryDto
        {
            StockQuantity = 5,
            ReorderLevel = -2
        };

        Assert.NotEmpty(Validate(dto));
    }

    // ADJUST STOCK DTO TESTS

    [Fact]
    public void AdjustStock_PositiveQuantity_ShouldPass()
    {
        var dto = new AdjustStockDto { Quantity = 5 };

        Assert.Empty(Validate(dto));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-3)]
    public void AdjustStock_ZeroOrNegativeQuantity_ShouldFail(int quantity)
    {
        var dto = new AdjustStockDto { Quantity = quantity };

        Assert.NotEmpty(Validate(dto));
    }

    // CREATE PAYMENT DTO TESTS

    [Theory]
    [InlineData("UPI")]
    [InlineData("Card")]
    [InlineData("CashOnDelivery")]
    public void CreatePayment_AllowedMethod_ShouldPass(string method)
    {
        var dto = new CreatePaymentDto
        {
            OrderId = 1,
            PaymentMethod = method
        };

        Assert.Empty(Validate(dto));
    }

    [Theory]
    [InlineData("")]
    [InlineData("Cash")]
    [InlineData("Bitcoin")]
    [InlineData("upi")]
    public void CreatePayment_InvalidMethod_ShouldFail(string method)
    {
        var dto = new CreatePaymentDto
        {
            OrderId = 1,
            PaymentMethod = method
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void CreatePayment_ZeroOrderId_ShouldFail()
    {
        var dto = new CreatePaymentDto
        {
            OrderId = 0,
            PaymentMethod = "UPI"
        };

        Assert.NotEmpty(Validate(dto));
    }

    // DAY 2 CATEGORY & PRODUCT DTO TESTS

    [Fact]
    public void CreateCategoryDto_ValidData_ShouldPass()
    {
        var dto = new CreateCategoryDto
        {
            CategoryName = "Electronics",
            Description = "Devices",
            IsActive = true
        };

        Assert.Empty(Validate(dto));
    }

    [Theory]
    [InlineData("")]
    [InlineData("A")]
    public void CreateCategoryDto_InvalidName_ShouldFail(string name)
    {
        var dto = new CreateCategoryDto
        {
            CategoryName = name
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void UpdateCategoryDto_TooLongName_ShouldFail()
    {
        var dto = new UpdateCategoryDto
        {
            CategoryName = new string('X', 101)
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-10)]
    public void CreateProductDto_InvalidPrice_ShouldFail(decimal price)
    {
        var dto = new CreateProductDto
        {
            ProductName = "Mouse",
            Price = price,
            CategoryId = 1
        };

        Assert.NotEmpty(Validate(dto));
    }

    [Fact]
    public void UpdateProductDto_InvalidCategoryId_ShouldFail()
    {
        var dto = new UpdateProductDto
        {
            ProductName = "Mouse",
            Price = 500m,
            CategoryId = 0
        };

        Assert.NotEmpty(Validate(dto));
    }
}
