using WebApiApp.Models;

namespace WebApiApp.Services;

public interface INotificationService {
    Task<List<NotificationResponseDto>> GetForUserAsync(
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task MarkReadAsync(
        Guid actorId,
        MarkReadRequestDto request,
        CancellationToken cancellationToken
    );
}