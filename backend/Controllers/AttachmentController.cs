using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WebApiApp.Exceptions;
using WebApiApp.Models;
using WebApiApp.Services;

namespace WebApiApp.Controllers;

[ApiController]
[Authorize]
[Route("api/attachments")]
public class AttachmentController : ControllerBase {
    private readonly IAttachmentService _attachmentService;

    public AttachmentController(IAttachmentService attachmentService) {
        _attachmentService = attachmentService;
    }

    [HttpPost]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<AttachmentResponseDto>> Upload(
        [FromBody] UploadAttachmentRequestDto request,
        CancellationToken cancellationToken
    ) {
        if (!Guid.TryParse(User.FindFirstValue("sub"), out var actorId)) {
            return Unauthorized();
        }

        try {
            var response = await _attachmentService.UploadTemporaryAsync(
                request,
                actorId,
                cancellationToken
            );

            return StatusCode(StatusCodes.Status201Created, response);
        }
        catch (AttachmentValidationException exception) {
            return BadRequest(exception.Errors);
        }
    }
}