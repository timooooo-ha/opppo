namespace WebApiApp.Exceptions;

public class AttachmentValidationException : Exception {
    public Dictionary<string, string> Errors { get; }

    public AttachmentValidationException(Dictionary<string, string> errors) {
        Errors = errors;
    }
}

public class AttachmentNotFoundException : Exception;

public class AttachmentAccessDeniedException : Exception;