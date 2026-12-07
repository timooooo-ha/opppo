using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Options;
using WebApiApp.Models;
using WebApiApp.Services;

namespace WebApiApp.Infrastructure;

public class S3FileStorage : IFileStorage {
    private readonly IAmazonS3 _s3;
    private readonly string _bucket;

    public S3FileStorage(
        IAmazonS3 s3,
        IOptions<S3Options> options
    ) {
        _s3 = s3;
        _bucket = options.Value.Bucket;
    }

    public async Task<StoredFile> UploadAsync(
        string storageKey,
        Stream content,
        string contentType,
        CancellationToken cancellationToken
    ) {
        var request = new PutObjectRequest {
            BucketName = _bucket,
            Key = storageKey,
            InputStream = content,
            ContentType = contentType
        };

        await _s3.PutObjectAsync(request, cancellationToken);

        return new StoredFile {
            StorageKey = storageKey
        };
    }

    public async Task<Stream> OpenReadAsync(
        string storageKey,
        CancellationToken cancellationToken
    ) {
        var request = new GetObjectRequest {
            BucketName = _bucket,
            Key = storageKey
        };

        var response = await _s3.GetObjectAsync(request, cancellationToken);

        return response.ResponseStream;
    }

    public async Task DeleteAsync(
        string storageKey,
        CancellationToken cancellationToken
    ) {
        var request = new DeleteObjectRequest {
            BucketName = _bucket,
            Key = storageKey,
        };

        await _s3.DeleteObjectAsync(request, cancellationToken);
    }
}