using WebApiApp.Models;

namespace WebApiApp.Services;

public interface ITicketService {
    Task<TicketResponseDto> CreateAsync(
        CreateTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<TicketListResponseDto> GetListAsync(
        TicketFilterRequestDto filter,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<TicketDetailsResponseDto> GetDetailsAsync(
        Guid ticketId,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<TicketResponseDto> UpdateAsync(
        Guid ticketId,
        UpdateTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<TicketResponseDto> PlanAsync(
        Guid ticketId,
        PlanTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<TicketResponseDto> StartAsync(
        Guid ticketId,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<TicketResponseDto> MarkFixedAsync(
        Guid ticketId,
        MarkFixedRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<TicketResponseDto> VerifyAsync(
        Guid ticketId,
        VerifyTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<TicketResponseDto> RejectAsync(
        Guid ticketId,
        RejectTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<CommentResponseDto> AddCommentAsync(
        Guid ticketId,
        AddCommentRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    );
}