using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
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

public class UpdateTicketRequestDto {
    [Required(ErrorMessage = "is required")]
    [MaxLength(200, ErrorMessage = "must be at most 200 characters")]
    public string Title { get; set; } = string.Empty;

    [Required(ErrorMessage = "is required")]
    public string Description { get; set; } = string.Empty;

    [Required(ErrorMessage = "is required")]
    public string ReproductionSteps { get; set; } = string.Empty;

    public Guid? ModuleId { get; set; }

    [Required(ErrorMessage = "is required")]
    public Priority? Priority { get; set; }

    [Required(ErrorMessage = "is required")]
    public List<Guid> AttachmentIds { get; set; } = [];
}

public class PlanTicketRequestDto {
    [Required(ErrorMessage = "is required")]
    public Guid? AssigneeId { get; set; }

    [Required(ErrorMessage = "is required")]
    public DateTime? Deadline { get; set; }

    [Required(ErrorMessage = "is required")]
    public Priority? Priority { get; set; }

    [Required(ErrorMessage = "is required")]
    public string Justification { get; set; } = string.Empty;
}

public class MarkFixedRequestDto {
    [Required(ErrorMessage = "is required")]
    [MaxLength(30, ErrorMessage = "must be at most 30 characters")]
    public string FixedInVersion { get; set; } = string.Empty;

    [Required(ErrorMessage = "is required")]
    [Url(ErrorMessage = "invalid URL format")]
    [MaxLength(1000, ErrorMessage = "must be at most 1000 characters")]
    public string FixLink { get; set; } = string.Empty;

    [MaxLength(2000, ErrorMessage = "must be at most 2000 characters")]
    public string? Note { get; set; }
}

public class VerifyTicketRequestDto {
    [Required(ErrorMessage = "is required")]
    public bool? IsApproved { get; set; }

    [MaxLength(2000, ErrorMessage = "must be at most 2000 characters")]
    public string? ReturnReason { get; set; }
}

public class RejectTicketRequestDto {
    [Required(ErrorMessage = "is required")]
    public RejectReason? Reason { get; set; }

    public Guid? DuplicateOfId { get; set; }

    [Required(ErrorMessage = "is required")]
    [MaxLength(2000, ErrorMessage = "must be at most 2000 characters")]
    public string Comment { get; set; } = string.Empty;
}

public class AddCommentRequestDto {
    [Required(ErrorMessage = "is required")]
    [MaxLength(2000, ErrorMessage = "must be at most 2000 characters")]
    public string Text { get; set; } = string.Empty;
}

public class TicketFilterRequestDto {
    [Required(ErrorMessage = "is required")]
    [FromQuery(Name = "project_id")]
    public Guid? ProjectId { get; set; }

    [FromQuery(Name = "status")]
    public TicketStatus? Status { get; set; }

    [FromQuery(Name = "priority")]
    public Priority? Priority { get; set; }

    [FromQuery(Name = "assignee_id")]
    public Guid? AssigneeId { get; set; }

    [FromQuery(Name = "module_id")]
    public Guid? ModuleId { get; set; }

    [FromQuery(Name = "search")]
    public string? Search { get; set; }

    [FromQuery(Name = "page")]
    [Range(1, int.MaxValue, ErrorMessage = "must be at least 1")]
    public int Page { get; set; } = 1;

    [FromQuery(Name = "page_size")]
    [Range(1, 100, ErrorMessage = "must be between 1 and 100")]
    public int PageSize { get; set; } = 20;
}

public class TicketListItemResponseDto {
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public int Number { get; set; }
    public string Title { get; set; } = string.Empty;
    public TicketStatus Status { get; set; }
    public Priority Priority { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorFullName { get; set; } = string.Empty;
    public Guid? AssigneeId { get; set; }
    public string? AssigneeFullName { get; set; } = string.Empty;
    public Guid? ModuleId { get; set; }
    public string? ModuleName { get; set; } = string.Empty;
    public DateTime? Deadline { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class TicketListResponseDto {
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public List<TicketListItemResponseDto> Items { get; set; } = [];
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
    public DateTime UpdatedAt { get; set; }
}

public class TicketDetailsResponseDto : TicketResponseDto {
    public string AuthorFullName { get; set; } = string.Empty;
    public string? AssigneeFullName { get; set; } = string.Empty;
    public string? ModuleName { get; set; } = string.Empty;

    public List<AttachmentResponseDto> Attachments { get; set; } = [];
    public List<CommentResponseDto> Comments { get; set; } = [];
    public List<HistoryEntryResponseDto> History { get; set; } = [];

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

public class CommentResponseDto {
    public Guid Id { get; set; }
    public Guid TicketId { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorFullName { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
    public CommentKind Kind { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class HistoryEntryResponseDto {
    public Guid Id { get; set; }
    public Guid ChangedById { get; set; }
    public string ChangedByFullName { get; set; } = string.Empty;
    public string Field { get; set; } = string.Empty;
    public string? OldValue { get; set; } = string.Empty;
    public string? NewValue { get; set; } = string.Empty;
    public DateTime ChangedAt { get; set; }
}