namespace WebApiApp.Models;

public class StoredFile {
    public string StorageKey { get; set; } = string.Empty;
}

public class DownloadedFile {
    public Stream Content { get; set; } = Stream.Null;
    public string ContentType { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
}