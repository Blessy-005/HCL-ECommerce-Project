using ECommerce.API.Data;
using ECommerce.API.DTOs.Payments;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using System.Security.Claims;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class PaymentsController : ControllerBase
{
    private readonly ECommerceDbContext _context;
    private readonly ILogger<PaymentsController> _logger;

    public PaymentsController(
        ECommerceDbContext context,
        ILogger<PaymentsController>? logger = null)
    {
        _context = context;
        _logger = logger ?? NullLogger<PaymentsController>.Instance;
    }

    private int? GetCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(userId, out var id) ? id : null;
    }

    private static PaymentResponseDto MapPayment(Payment payment)
    {
        return new PaymentResponseDto
        {
            PaymentId = payment.PaymentId,
            OrderId = payment.OrderId,
            Amount = payment.Amount,
            PaymentMethod = payment.PaymentMethod,
            PaymentStatus = payment.PaymentStatus,
            PaymentDate = payment.PaymentDate
        };
    }

    // POST: api/payments
    [HttpPost]
    public async Task<ActionResult<PaymentResponseDto>> CreatePayment(
        CreatePaymentDto request)
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        if (request == null || request.OrderId <= 0)
            return BadRequest("Valid OrderId is required.");

        if (request.PaymentMethod is not ("UPI" or "Card" or "CashOnDelivery"))
            return BadRequest("Payment method must be UPI, Card, or CashOnDelivery.");

        var order = await _context.Orders
            .FirstOrDefaultAsync(o =>
                o.OrderId == request.OrderId &&
                o.UserId == userId.Value);

        if (order == null)
            return NotFound("Order not found.");

        if (order.Status == "Cancelled")
            return BadRequest("Payment cannot be created for a cancelled order.");

        if (order.Status == "Completed")
            return BadRequest("Order has already been paid.");

        var existingPayment = await _context.Payments
            .AnyAsync(p => p.OrderId == order.OrderId);

        if (existingPayment)
            return Conflict("A payment already exists for this order.");

        var payment = new Payment
        {
            OrderId = order.OrderId,
            Amount = order.TotalAmount,
            PaymentMethod = request.PaymentMethod,
            PaymentStatus = "Pending",
            PaymentDate = null
        };

        _context.Payments.Add(payment);
        await _context.SaveChangesAsync();

        _logger.LogInformation(
            "Simulated payment created: PaymentId={PaymentId}, OrderId={OrderId}, UserId={UserId}, Method={PaymentMethod}, Amount={Amount}.",
            payment.PaymentId,
            payment.OrderId,
            userId.Value,
            payment.PaymentMethod,
            payment.Amount);

        return CreatedAtAction(
            nameof(GetPaymentByOrderId),
            new { orderId = payment.OrderId },
            MapPayment(payment));
    }

    // GET: api/payments/order/{orderId}
    [HttpGet("order/{orderId:int}")]
    public async Task<ActionResult<PaymentResponseDto>> GetPaymentByOrderId(
        int orderId)
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        var payment = await _context.Payments
            .Include(p => p.Order)
            .FirstOrDefaultAsync(p =>
                p.OrderId == orderId &&
                p.Order.UserId == userId.Value);

        if (payment == null)
            return NotFound("Payment not found.");

        return Ok(MapPayment(payment));
    }

    // PUT: api/payments/{id}/status
    [HttpPut("{id:int}/status")]
    public async Task<ActionResult<PaymentResponseDto>> UpdatePaymentStatus(
        int id, [FromBody] UpdatePaymentStatusDto? request)
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        if (id <= 0)
            return BadRequest("Invalid payment ID.");

        var targetStatus = request?.PaymentStatus?.Trim();
        if (targetStatus is not ("Completed" or "Failed"))
            return BadRequest("Payment status must be Completed or Failed.");

        await using var transaction = await _context.Database.BeginTransactionAsync();

        var payment = await _context.Payments
            .Include(p => p.Order)
            .FirstOrDefaultAsync(p =>
                p.PaymentId == id &&
                p.Order.UserId == userId.Value);

        if (payment == null)
            return NotFound("Payment not found.");

        if (payment.Order.Status == "Cancelled")
            return BadRequest("Payment cannot be updated for a cancelled order.");

        if (payment.PaymentStatus == "Completed")
            return Conflict("Completed payments cannot be modified.");

        payment.PaymentStatus = targetStatus;
        payment.PaymentDate = DateTime.UtcNow;

        if (targetStatus == "Completed")
            payment.Order.Status = "Completed";

        await _context.SaveChangesAsync();
        await transaction.CommitAsync();

        _logger.LogInformation(
            "Simulated payment status updated: PaymentId={PaymentId}, OrderId={OrderId}, PaymentStatus={PaymentStatus}, OrderStatus={OrderStatus}.",
            payment.PaymentId,
            payment.OrderId,
            payment.PaymentStatus,
            payment.Order.Status);

        return Ok(MapPayment(payment));
    }
}
