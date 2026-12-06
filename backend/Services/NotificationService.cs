using Microsoft.EntityFrameworkCore;
using WebApiApp.Data;
using WebApiApp.Models;

namespace WebApiApp.Services;

public class NotificationService : INotificationService {
    private readonly AppDbContext _context;

    public NotificationService(
        AppDbContext context
    ) {
        _context = context;
    }

    public async Task<List<NotificationResponseDto>> GetForUserAsync(
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        return await _context.Notifications
            .AsNoTracking()
            .Where(notification => notification.RecipientId == actorId)
            .OrderBy(notification => notification.IsRead)
            .ThenByDescending(notification => notification.CreatedAt)
            .ThenByDescending(notification => notification.Id)
            .Select(notification => new NotificationResponseDto {
                Id = notification.Id,
                TicketId = notification.TicketId,
                ProjectId = notification.ProjectId,
                EventType = notification.Event,
                Text = notification.Text,
                CreatedAt = notification.CreatedAt,
                IsRead = notification.IsRead
            })
            .ToListAsync(cancellationToken);
    }

    public async Task MarkReadAsync(
        Guid actorId,
        MarkReadRequestDto request,
        CancellationToken cancellationToken
    ) {
        var ids = request.Ids
            .Distinct()
            .ToList();

        var notifications = await _context.Notifications
            .Where(notification =>
                notification.RecipientId == actorId &&
                ids.Contains(notification.Id))
            .ToListAsync(cancellationToken);

        foreach (var notification in notifications) {
            if (!notification.IsRead) {
                notification.IsRead = true;
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
    }
}