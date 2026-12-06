using System.ComponentModel.DataAnnotations;
using WebApiApp.Data.Entities;

namespace WebApiApp.Models;

public class NotificationResponseDto {
    public Guid Id { get; set; }
    public Guid? TicketId { get; set; }
    public Guid? ProjectId { get; set; }
    public EventType EventType { get; set; }
    public string Text { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public bool IsRead { get; set; }
}

public class MarkReadRequestDto {
    [Required(ErrorMessage = "is required")]
    [MinLength(1, ErrorMessage = "must contatin at least 1 item")]
    public List<Guid> Ids { get; set; } = [];
}