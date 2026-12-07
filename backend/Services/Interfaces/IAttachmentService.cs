using WebApiApp.Models;

namespace WebApiApp.Services;

public interface IAttachmentService {
    Task<AttachmentResponseDto> UploadTemporaryAsync(
        UploadAttachmentRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<DownloadedFile> DownloadAsync(
        Guid attachmentId,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task DeleteTemporaryAsync(
        Guid attachmentId,
        Guid actorId,
        CancellationToken cancellationToken
    );
}