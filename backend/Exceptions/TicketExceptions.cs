namespace WebApiApp.Exceptions;

public class TicketValidationException : Exception {
    public Dictionary<string, string> Errors { get; }

    public TicketValidationException(Dictionary<string, string> errors) {
        Errors = errors;
    }
}

public class TicketNotFoundException : Exception;