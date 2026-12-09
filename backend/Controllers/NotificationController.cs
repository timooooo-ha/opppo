using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WebApiApp.Exceptions;
using WebApiApp.Models;
using WebApiApp.Services;

namespace WebApiApp.Controllers;

[ApiController]
[Authorize]
[Route("api/notifications")]
public class NotificationController : ControllerBase {
    private readonly INotificationService _notificationService;

    public NotificationController(INotificationService notificationService) {
        _notificationService = notificationService;
    }

    [HttpGet]
    public async Task<ActionResult<NotificationResponseDto>> GetList(
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        var response = await _notificationService.GetForUserAsync(
            actorId,
            cancellationToken
        );

        return Ok(response);
    }

    [HttpPost("mark-read")]
    public async Task<ActionResult> MarkRead(
        [FromBody] MarkReadRequestDto request,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        await _notificationService.MarkReadAsync(
            actorId,
            request,
            cancellationToken
        );

        return NoContent();
    }
}