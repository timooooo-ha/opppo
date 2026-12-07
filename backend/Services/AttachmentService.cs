using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using WebApiApp.Data;
using WebApiApp.Data.Entities;
using WebApiApp.Exceptions;
using WebApiApp.Models;

namespace WebApiApp.Services;

public class AttachmentService : IAttachmentService {
    private const long MaxFileSizeBytes = 20 * 1024 * 1024;
    private static readonly HashSet<string> AllowedExtensions = [
        ".png",
        ".jpg",
        ".gif",
        ".txt",
        ".log",
        ".zip",
    ];

    private readonly AppDbContext _context;
    private readonly IFileStorage _fileStorage;
    private readonly ProjectAccessService _projectAccessService;
    private readonly ILogger<AttachmentService> _logger;

    public AttachmentService(
        AppDbContext context,
        IFileStorage fileStorage,
        ProjectAccessService projectAccessService,
        ILogger<AttachmentService> logger

    ) {
        _context = context;
        _fileStorage = fileStorage;
        _logger = logger;
        _projectAccessService = projectAccessService;
    }

    public async Task<AttachmentResponseDto> UploadTemporaryAsync(
        UploadAttachmentRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var file = request.File;
        var extension = ValidateFile(file);
        var fileName = GetFileName(file!);
        var mimeType = GetMimeType(extension);

        var now = DateTime.UtcNow;
        var attachmentId = Guid.NewGuid();
        var storageKey = $"attachments/{attachmentId}";

        var attachment = new AttachmentEntity {
            Id = attachmentId,
            TicketId = null,
            UploadedById = actorId,
            FileName = fileName,
            MimeType = mimeType,
            SizeBytes = file!.Length,
            StorageKey = storageKey,
            UploadedAt = now,
            ExpiresAt = now.AddHours(24)
        };

        var uploaded = false;

        try {
            await using var content = file.OpenReadStream();

            var storedFile = await _fileStorage.UploadAsync(
                storageKey,
                content,
                mimeType,
                cancellationToken
            );

            uploaded = true;
            attachment.StorageKey = storedFile.StorageKey;

            _context.Attachments.Add(attachment);
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch {
            if (uploaded) {
                try {
                    await _fileStorage.DeleteAsync(
                        storageKey,
                        CancellationToken.None
                    );
                }
                catch (Exception cleanupException) {
                    _logger.LogError(
                        cleanupException,
                        "Failed on delete orphaned S3 object {storageKey}",
                        storageKey
                    );
                }
            }

            throw;
        }

        return MapToResponse(attachment);
    }

    public async Task<DownloadedFile> DownloadAsync(
        Guid attachmentId,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var attachment = await _context.Attachments
            .AsNoTracking()
            .Include(item => item.Ticket)
            .SingleOrDefaultAsync(
                item => item.Id == attachmentId,
                cancellationToken);

        if (attachment is null) {
            throw new AttachmentNotFoundException();
        }

        if (attachment.TicketId is null) {
            if (attachment.UploadedById != actorId) {
                throw new AttachmentAccessDeniedException();
            }
        }
        else {
            await _projectAccessService.EnsureMemberAsync(
                actorId,
                attachment.Ticket!.ProjectId,
                cancellationToken
            );
        }

        var content = await _fileStorage.OpenReadAsync(
            attachment.StorageKey,
            cancellationToken
        );

        return new DownloadedFile {
            Content = content,
            ContentType = attachment.MimeType,
            FileName = attachment.FileName
        };
    }

    public async Task DeleteTemporaryAsync(
        Guid attachmentId,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var attachment = await _context.Attachments
            .SingleOrDefaultAsync(
                item => item.Id == attachmentId,
                cancellationToken);

        if (attachment is null) {
            throw new AttachmentNotFoundException();
        }

        if (attachment.UploadedById != actorId) {
            throw new AttachmentAccessDeniedException();
        }

        if (attachment.TicketId is not null) {
            throw new AttachmentConflictException(new Dictionary<string, string> {
                ["attachment"] = "attached file cannot be deleted"
            });
        }

        await _fileStorage.DeleteAsync(
            attachment.StorageKey,
            cancellationToken
        );

        _context.Attachments.Remove(attachment);
        await _context.SaveChangesAsync(cancellationToken);
    }

    private static string ValidateFile(IFormFile? file) {
        if (file is null) {
            throw new AttachmentValidationException(new Dictionary<string, string> {
                ["file"] = "is required"
            });
        }

        if (file.Length == 0) {
            throw new AttachmentValidationException(new Dictionary<string, string> {
                ["file"] = "must not be empty"
            });
        }

        if (file.Length > MaxFileSizeBytes) {
            throw new AttachmentValidationException(new Dictionary<string, string> {
                ["file"] = "must be at most 20 MB"
            });
        }

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

        if (!AllowedExtensions.Contains(extension)) {
            throw new AttachmentValidationException(new Dictionary<string, string> {
                ["file"] = "supported extensions: png, jpg, gif, txt, log, zip"
            });
        }

        return extension;
    }

    private static string GetFileName(IFormFile file) {
        var fileName = Path.GetFileName(file.FileName.Replace('\\', '/')).Trim();

        if (fileName.Length == 0) {
            throw new AttachmentValidationException(new Dictionary<string, string> {
                ["file"] = "file name is reqired"
            });
        }

        if (fileName.Length > 255) {
            throw new AttachmentValidationException(new Dictionary<string, string> {
                ["file"] = "file name must be at most 255 characters"
            });
        }

        return fileName;
    }

    private static string GetMimeType(string extension) {
        return extension switch {
            ".png" => "image/png",
            ".jpg" => "image/jpg",
            ".gif" => "image/gif",
            ".txt" => "text/plain",
            ".log" => "text/plain",
            ".zip" => "application/zip",
            _ => throw new InvalidOperationException("Unsupported file extension")
        };
    }

    private static AttachmentResponseDto MapToResponse(AttachmentEntity attachment) {
        return new AttachmentResponseDto {
            Id = attachment.Id,
            TicketId = attachment.TicketId,
            UploadedById = attachment.UploadedById,
            FileName = attachment.FileName,
            MimeType = attachment.MimeType,
            SizeBytes = attachment.SizeBytes,
            UploadedAt = attachment.UploadedAt,
            ExpiresAt = attachment.ExpiresAt
        };
    }
}