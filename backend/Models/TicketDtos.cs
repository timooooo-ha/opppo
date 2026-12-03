using System.ComponentModel.DataAnnotations;
using WebApiApp.Data.Entities;

namespace WebApiApp.Models;

public class CreateTicketRequestDto {
    [Required(ErrorMessage = "is required")]
    public Guid? ProjectId { get; set; }

    [Required(ErrorMessage = "is required")]
    [MaxLength(200, ErrorMessage = "must be at most 200 characters")]
    public string Title { get; set; } = string.Empty;

    [Required(ErrorMessage = "is required")]
    public string Description { get; set; } = string.Empty;

    [Required(ErrorMessage = "is required")]
    public string ReproductionSteps { get; set; } = string.Empty;

    public Guid? ModuleId { get; set; }

    public List<Guid> AttachmentIds { get; set; } = [];

    public Priority? Priority { get; set; }
}

public class TicketResponseDto {
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public int Number { get; set; }
    public Guid AuthorId { get; set; }
    public Guid? AssigneeId { get; set; }
    public Guid? ModuleId { get; set; }
    public Guid? DuplicateOfId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string ReproductionSteps { get; set; } = string.Empty;
    public Priority Priority { get; set; }
    public TicketStatus Status { get; set; }
    public DateTime? Deadline { get; set; }
    public string? PlanJustification { get; set; }
    public string? FixedInVersion { get; set; }
    public string? FixLink { get; set; }
    public RejectReason? RejectReason { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}