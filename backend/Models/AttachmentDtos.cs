using System.ComponentModel.DataAnnotations;

namespace WebApiApp.Models;

public class UploadAttachmentRequestDto {

    [Required(ErrorMessage = "is required")]
    public IFormFile? File { get; set; }
}

public class AttachmentResponseDto {
    public Guid Id { get; set; }
    public Guid? TicketId { get; set; }
    public Guid UploadedById { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string MimeType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public DateTime UploadedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
}