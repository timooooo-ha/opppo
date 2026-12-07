using WebApiApp.Models;

namespace WebApiApp.Services;

public interface IFileStorage {
    Task<StoredFile> UploadAsync(
        string storageKey,
        Stream content,
        string contentType,
        CancellationToken cancellationToken
    );

    Task<Stream> OpenReadAsync(
        string storageKey,
        CancellationToken cancellationToken
    );

    Task DeleteAsync(
        string storageKey,
        CancellationToken cancellationToken
    );
}