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

    [Fact]
    public async Task UpdatePaymentStatus_Completed_ShouldUpdatePaymentAndOrderStatus()
    {
        var user = await SeedUserAsync();
        var order = await SeedOrderAsync(user.UserId, totalAmount: 1999m);
        var payment = new Payment
        {
            OrderId = order.OrderId,
            Amount = order.TotalAmount,
            PaymentMethod = "UPI",
            PaymentStatus = "Pending"
        };
        Context.Payments.Add(payment);
        await Context.SaveChangesAsync();

        SetUser(_controller, user.UserId);
        var result = await _controller.UpdatePaymentStatus(payment.PaymentId, new UpdatePaymentStatusDto
        {
            PaymentStatus = "Completed"
        });

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<PaymentResponseDto>(okResult.Value);
        Assert.Equal("Completed", dto.PaymentStatus);
        Assert.NotNull(dto.PaymentDate);

        Context.ChangeTracker.Clear();
        var savedOrder = await Context.Orders.SingleAsync(o => o.OrderId == order.OrderId);
        Assert.Equal("Completed", savedOrder.Status);
    }

    [Fact]
    public async Task UpdatePaymentStatus_FailedThenCompleted_ShouldAllowRetryAndLockAfterCompletion()
    {
        var user = await SeedUserAsync();
        var order = await SeedOrderAsync(user.UserId, totalAmount: 1200m);
        var payment = new Payment
        {
            OrderId = order.OrderId,
            Amount = order.TotalAmount,
            PaymentMethod = "Card",
            PaymentStatus = "Pending"
        };
        Context.Payments.Add(payment);
        await Context.SaveChangesAsync();

        SetUser(_controller, user.UserId);

        var failedResult = await _controller.UpdatePaymentStatus(payment.PaymentId, new UpdatePaymentStatusDto
        {
            PaymentStatus = "Failed"
        });
        var failedDto = Assert.IsType<PaymentResponseDto>(Assert.IsType<OkObjectResult>(failedResult.Result).Value);
        Assert.Equal("Failed", failedDto.PaymentStatus);
        Assert.Equal("Pending", (await Context.Orders.AsNoTracking().SingleAsync(o => o.OrderId == order.OrderId)).Status);

        var completedResult = await _controller.UpdatePaymentStatus(payment.PaymentId, new UpdatePaymentStatusDto
        {
            PaymentStatus = "Completed"
        });
        Assert.IsType<OkObjectResult>(completedResult.Result);

        var modifyCompleted = await _controller.UpdatePaymentStatus(payment.PaymentId, new UpdatePaymentStatusDto
        {
            PaymentStatus = "Failed"
        });
        Assert.IsType<ConflictObjectResult>(modifyCompleted.Result);
    }

    [Fact]
    public async Task UpdatePaymentStatus_OtherUserOrCancelledOrderOrInvalidStatus_ShouldReject()
    {
        var owner = await SeedUserAsync("payowner@example.com");
        var other = await SeedUserAsync("payother@example.com");
        var cancelledOrder = await SeedOrderAsync(owner.UserId, status: "Cancelled");
        var payment = new Payment
        {
            OrderId = cancelledOrder.OrderId,
            Amount = cancelledOrder.TotalAmount,
            PaymentMethod = "UPI",
            PaymentStatus = "Pending"
        };
        Context.Payments.Add(payment);
        await Context.SaveChangesAsync();

        SetUser(_controller, other.UserId);
        var otherResp = await _controller.UpdatePaymentStatus(payment.PaymentId, new UpdatePaymentStatusDto
        {
            PaymentStatus = "Completed"
        });
        Assert.IsType<NotFoundObjectResult>(otherResp.Result);

        SetUser(_controller, owner.UserId);
        var invalidStatusResp = await _controller.UpdatePaymentStatus(payment.PaymentId, new UpdatePaymentStatusDto
        {
            PaymentStatus = "Refunded"
        });
        Assert.IsType<BadRequestObjectResult>(invalidStatusResp.Result);

        var cancelledResp = await _controller.UpdatePaymentStatus(payment.PaymentId, new UpdatePaymentStatusDto
        {
            PaymentStatus = "Completed"
        });
        Assert.IsType<BadRequestObjectResult>(cancelledResp.Result);
    }
}
