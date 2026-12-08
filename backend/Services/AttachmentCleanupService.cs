using Microsoft.EntityFrameworkCore;
using WebApiApp.Data;

namespace WebApiApp.Services;

public class AttachmentCleanupService : BackgroundService {
    private static readonly TimeSpan CleanupInterval = TimeSpan.FromHours(1);
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<AttachmentCleanupService> _logger;

    public AttachmentCleanupService(
        IServiceScopeFactory scopeFactory,
        ILogger<AttachmentCleanupService> logger
    ) {
        _logger = logger;
        _scopeFactory = scopeFactory;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken) {
        while (!stoppingToken.IsCancellationRequested) {
            try {
                await CleanupExpiredAsync(
                    DateTime.UtcNow,
                    stoppingToken
                );
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) {
                break;
            }
            catch (Exception exception) {

                _logger.LogError(
                    exception,
                    "Attachment cleanup run failed"
                );
            }

            try {
                await Task.Delay(CleanupInterval, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) {
                break;
            }

        }
    }

    public async Task CleanupExpiredAsync(
        DateTime now,
        CancellationToken cancellationToken
    ) {
        await using var scope = _scopeFactory.CreateAsyncScope();

        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var fileStorage = scope.ServiceProvider.GetRequiredService<IFileStorage>();

        var expiredAttachments = await context.Attachments
            .AsNoTracking()
            .Where(attachment =>
                attachment.TicketId == null && attachment.ExpiresAt < now
            )
            .ToListAsync(cancellationToken);

        foreach (var attachment in expiredAttachments) {
            try {
                await fileStorage.DeleteAsync(
                    attachment.StorageKey,
                    cancellationToken
                );

                context.Attachments.Remove(attachment);
                await context.SaveChangesAsync(cancellationToken);
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) {
                throw;
            }
            catch (Exception exception) {
                context.ChangeTracker.Clear();

                _logger.LogError(
                    exception,
                    "Failed to delete expired attachment {AttachmentId} with storage key {StorageKey}",
                    attachment.Id,
                    attachment.StorageKey
                );
            }
        }
    }
}