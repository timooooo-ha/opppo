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
        catch (TicketConflictException exception) {
            return Conflict(exception.Errors);
        }
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<TicketResponseDto>> Update(
        [FromRoute] Guid id,
        [FromBody] UpdateTicketRequestDto request,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _ticketService.UpdateAsync(
                id,
                request,
                actorId,
                cancellationToken
            );

            return Ok(response);
        }
        catch (TicketNotFoundException) {
            return NotFound();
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
        catch (TicketConflictException exception) {
            return Conflict(exception.Errors);
        }
    }

    [HttpPut("{id:guid}/plan")]
    public async Task<ActionResult<TicketResponseDto>> Plan(
        [FromRoute] Guid id,
        [FromBody] PlanTicketRequestDto request,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _ticketService.PlanAsync(
                id,
                request,
                actorId,
                cancellationToken
            );

            return Ok(response);
        }
        catch (TicketNotFoundException) {
            return NotFound();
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
        catch (TicketConflictException exception) {
            return Conflict(exception.Errors);
        }
    }

    [HttpPost("{id:guid}/start")]
    public async Task<ActionResult<TicketResponseDto>> Start(
        [FromRoute] Guid id,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _ticketService.StartAsync(
                id,
                actorId,
                cancellationToken
            );

            return Ok(response);
        }
        catch (TicketNotFoundException) {
            return NotFound();
        }
        catch (ProjectNotFoundException) {
            return NotFound();
        }
        catch (ProjectAccessDeniedException) {
            return Forbid();
        }
        catch (TicketConflictException exception) {
            return Conflict(exception.Errors);
        }
    }

    [HttpPost("{id:guid}/fix")]
    public async Task<ActionResult<TicketResponseDto>> MarkFixed(
        [FromRoute] Guid id,
        [FromBody] MarkFixedRequestDto request,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _ticketService.MarkFixedAsync(
                id,
                request,
                actorId,
                cancellationToken
            );

            return Ok(response);
        }
        catch (TicketNotFoundException) {
            return NotFound();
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
        catch (TicketConflictException exception) {
            return Conflict(exception.Errors);
        }
    }

    [HttpPost("{id:guid}/verify")]
    public async Task<ActionResult<TicketResponseDto>> Verify(
        [FromRoute] Guid id,
        [FromBody] VerifyTicketRequestDto request,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _ticketService.VerifyAsync(
                id,
                request,
                actorId,
                cancellationToken
            );

            return Ok(response);
        }
        catch (TicketNotFoundException) {
            return NotFound();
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
        catch (TicketConflictException exception) {
            return Conflict(exception.Errors);
        }
    }

    [HttpPost("{id:guid}/reject")]
    public async Task<ActionResult<TicketResponseDto>> Reject(
        [FromRoute] Guid id,
        [FromBody] RejectTicketRequestDto request,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _ticketService.RejectAsync(
                id,
                request,
                actorId,
                cancellationToken
            );

            return Ok(response);
        }
        catch (TicketNotFoundException) {
            return NotFound();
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
        catch (TicketConflictException exception) {
            return Conflict(exception.Errors);
        }
    }

    [HttpPost("{id:guid}/comments")]
    public async Task<ActionResult<CommentResponseDto>> AddComment(
        [FromRoute] Guid id,
        [FromBody] AddCommentRequestDto request,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _ticketService.AddCommentAsync(
                id,
                request,
                actorId,
                cancellationToken
            );

            return StatusCode(StatusCodes.Status201Created, response);
        }
        catch (TicketNotFoundException) {
            return NotFound();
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

    [HttpGet]
    public async Task<ActionResult<TicketListResponseDto>> GetList(
        [FromQuery] TicketFilterRequestDto filter,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _ticketService.GetListAsync(
                filter,
                actorId,
                cancellationToken
            );

            return Ok(response);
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

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<TicketDetailsResponseDto>> GetDetails(
        [FromRoute] Guid id,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _ticketService.GetDetailsAsync(
                id,
                actorId,
                cancellationToken
            );

            return Ok(response);
        }
        catch (TicketNotFoundException) {
            return NotFound();
        }
        catch (ProjectNotFoundException) {
            return NotFound();
        }
        catch (ProjectAccessDeniedException) {
            return Forbid();
        }
    }
}