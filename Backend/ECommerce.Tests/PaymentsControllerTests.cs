using ECommerce.API.Controllers;
using ECommerce.API.DTOs.Payments;
using ECommerce.API.Models;
using ECommerce.Tests.TestHelpers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Tests;

public class PaymentsControllerTests : SqliteTestBase
{
    private readonly PaymentsController _controller;

    public PaymentsControllerTests()
    {
        _controller = new PaymentsController(Context);
    }

    private async Task<Order> SeedOrderAsync(int userId, decimal totalAmount = 1500m, string status = "Pending")
    {
        var order = new Order
        {
            UserId = userId,
            OrderDate = DateTime.UtcNow,
            TotalAmount = totalAmount,
            Status = status
        };
        Context.Orders.Add(order);
        await Context.SaveChangesAsync();
        return order;
    }

    [Fact]
    public async Task CreatePayment_WithoutUserClaim_ShouldReturnUnauthorized()
    {
        SetUser(_controller, null);

        var result = await _controller.CreatePayment(new CreatePaymentDto
        {
            OrderId = 1,
            PaymentMethod = "UPI"
        });

        Assert.IsType<UnauthorizedResult>(result.Result);
    }

    [Fact]
    public async Task CreatePayment_MissingOrOtherUsersOrder_ShouldReturnNotFound()
    {
        var owner = await SeedUserAsync("owner@example.com");
        var other = await SeedUserAsync("other@example.com");
        var order = await SeedOrderAsync(owner.UserId);

        SetUser(_controller, other.UserId);

        var result = await _controller.CreatePayment(new CreatePaymentDto
        {
            OrderId = order.OrderId,
            PaymentMethod = "UPI"
        });

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.Equal("Order not found.", notFound.Value);
    }

    [Fact]
    public async Task CreatePayment_CancelledOrder_ShouldReturnBadRequest()
    {
        var user = await SeedUserAsync();
        var order = await SeedOrderAsync(user.UserId, status: "Cancelled");

        SetUser(_controller, user.UserId);

        var result = await _controller.CreatePayment(new CreatePaymentDto
        {
            OrderId = order.OrderId,
            PaymentMethod = "Card"
        });

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("Payment cannot be created for a cancelled order.", badRequest.Value);
    }

    [Fact]
    public async Task CreatePayment_DuplicatePayment_ShouldReturnConflict()
    {
        var user = await SeedUserAsync();
        var order = await SeedOrderAsync(user.UserId, totalAmount: 2400m);

        Context.Payments.Add(new Payment
        {
            OrderId = order.OrderId,
            Amount = order.TotalAmount,
            PaymentMethod = "UPI",
            PaymentStatus = "Pending"
        });
        await Context.SaveChangesAsync();

        SetUser(_controller, user.UserId);

        var result = await _controller.CreatePayment(new CreatePaymentDto
        {
            OrderId = order.OrderId,
            PaymentMethod = "Card"
        });

        var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Equal("A payment already exists for this order.", conflict.Value);
    }

    [Fact]
    public async Task CreatePayment_ValidOrder_ShouldCreatePendingPaymentUsingOrderTotal()
    {
        var user = await SeedUserAsync();
        var order = await SeedOrderAsync(user.UserId, totalAmount: 3499.50m);

        SetUser(_controller, user.UserId);

        var result = await _controller.CreatePayment(new CreatePaymentDto
        {
            OrderId = order.OrderId,
            PaymentMethod = "CashOnDelivery"
        });

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        var dto = Assert.IsType<PaymentResponseDto>(created.Value);

        Assert.Equal(order.OrderId, dto.OrderId);
        Assert.Equal(3499.50m, dto.Amount);
        Assert.Equal("CashOnDelivery", dto.PaymentMethod);
        Assert.Equal("Pending", dto.PaymentStatus);
        Assert.Null(dto.PaymentDate);

        var saved = await Context.Payments.SingleAsync(p => p.OrderId == order.OrderId);
        Assert.Equal(3499.50m, saved.Amount);
    }

    [Fact]
    public async Task GetPaymentByOrderId_WithoutUserClaim_ShouldReturnUnauthorized()
    {
        SetUser(_controller, null);

        var result = await _controller.GetPaymentByOrderId(1);

        Assert.IsType<UnauthorizedResult>(result.Result);
    }

    [Fact]
    public async Task GetPaymentByOrderId_OtherUsersOrder_ShouldReturnNotFound()
    {
        var owner = await SeedUserAsync("owner2@example.com");
        var other = await SeedUserAsync("other2@example.com");
        var order = await SeedOrderAsync(owner.UserId);

        Context.Payments.Add(new Payment
        {
            OrderId = order.OrderId,
            Amount = order.TotalAmount,
            PaymentMethod = "UPI",
            PaymentStatus = "Pending"
        });
        await Context.SaveChangesAsync();

        SetUser(_controller, other.UserId);
        var result = await _controller.GetPaymentByOrderId(order.OrderId);

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.Equal("Payment not found.", notFound.Value);
    }

    [Fact]
    public async Task GetPaymentByOrderId_OwnOrder_ShouldReturnPayment()
    {
        var user = await SeedUserAsync();
        var order = await SeedOrderAsync(user.UserId, totalAmount: 999m);

        Context.Payments.Add(new Payment
        {
            OrderId = order.OrderId,
            Amount = order.TotalAmount,
            PaymentMethod = "UPI",
            PaymentStatus = "Pending"
        });
        await Context.SaveChangesAsync();

        SetUser(_controller, user.UserId);
        var result = await _controller.GetPaymentByOrderId(order.OrderId);

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<PaymentResponseDto>(okResult.Value);
        Assert.Equal(order.OrderId, dto.OrderId);
        Assert.Equal(999m, dto.Amount);
        Assert.Equal("UPI", dto.PaymentMethod);
    }
}
