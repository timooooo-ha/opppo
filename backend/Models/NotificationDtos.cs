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