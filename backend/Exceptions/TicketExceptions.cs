namespace WebApiApp.Exceptions;

public class TicketValidationException : Exception {
    public Dictionary<string, string> Errors { get; }

    public TicketValidationException(Dictionary<string, string> errors) {
        Errors = errors;
    }
}

public class TicketNotFoundException : Exception;

public class TicketConflictException : Exception {
    public Dictionary<string, string> Errors { get; }

    public TicketConflictException(Dictionary<string, string> errors) {
        Errors = errors;
    }
}