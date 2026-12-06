using ECommerce.API.Data;
using ECommerce.API.DTOs.Payments;
using ECommerce.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace ECommerce.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class PaymentsController : ControllerBase
{
    private readonly ECommerceDbContext _context;

    public PaymentsController(ECommerceDbContext context)
    {
        _context = context;
    }

    private int? GetCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(userId, out var id) ? id : null;
    }

    // POST: api/payments
    [HttpPost]
    public async Task<ActionResult<PaymentResponseDto>> CreatePayment(
        CreatePaymentDto request)
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return Unauthorized();

        var order = await _context.Orders
            .FirstOrDefaultAsync(o =>
                o.OrderId == request.OrderId &&
                o.UserId == userId.Value);

        if (order == null)
            return NotFound("Order not found.");

        if (order.Status == "Cancelled")
            return BadRequest("Payment cannot be created for a cancelled order.");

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

        var response = new PaymentResponseDto
        {
            PaymentId = payment.PaymentId,
            OrderId = payment.OrderId,
            Amount = payment.Amount,
            PaymentMethod = payment.PaymentMethod,
            PaymentStatus = payment.PaymentStatus,
            PaymentDate = payment.PaymentDate
        };

        return CreatedAtAction(
            nameof(GetPaymentByOrderId),
            new { orderId = payment.OrderId },
            response);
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

        return Ok(new PaymentResponseDto
        {
            PaymentId = payment.PaymentId,
            OrderId = payment.OrderId,
            Amount = payment.Amount,
            PaymentMethod = payment.PaymentMethod,
            PaymentStatus = payment.PaymentStatus,
            PaymentDate = payment.PaymentDate
        });
    }
}
