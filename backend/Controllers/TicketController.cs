using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WebApiApp.Exceptions;
using WebApiApp.Models;
using WebApiApp.Services;

namespace WebApiApp.Controllers;

[ApiController]
[Authorize]
[Route("api/tickets")]
public class TicketController : ControllerBase {
    private readonly ITicketService _ticketService;

    public TicketController(ITicketService ticketService) {
        _ticketService = ticketService;
    }

    [HttpPost]
    public async Task<ActionResult<TicketResponseDto>> Create(
        [FromBody] CreateTicketRequestDto request,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _ticketService.CreateAsync(
                request,
                actorId,
                cancellationToken
            );

            return StatusCode(StatusCodes.Status201Created, response);
        }
        catch (ProjectNotFoundException) {
            return NotFound();
        }
        catch (ProjectAccessDeniedException) {
            return Forbid();
        }
        catch (TicketValidationException exception) {
            return BadRequest(exception.Errors);
        }
    }
}