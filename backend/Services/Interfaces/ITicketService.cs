using WebApiApp.Models;

namespace WebApiApp.Services;

public interface ITicketService {
    Task<TicketResponseDto> CreateAsync(
        CreateTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    );
}