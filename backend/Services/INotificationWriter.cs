

using WebApiApp.Data.Entities;

namespace WebApiApp.Services;

public interface INotificationWriter {

    void Add(
        Guid recipientId,
        EventType eventType,
        string text,
        DateTime createdAt,
        Guid? projectId = null,
        Guid? ticketId = null
    );
}
