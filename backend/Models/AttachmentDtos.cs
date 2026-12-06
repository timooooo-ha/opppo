using System.ComponentModel.DataAnnotations;

namespace WebApiApp.Models;

public class UploadAttachmentRequestDto {

    [Required(ErrorMessage = "is required")]
    public IFormFile? File { get; set; }
}