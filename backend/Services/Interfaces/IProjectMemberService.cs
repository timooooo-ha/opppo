using WebApiApp.Models;

namespace WebApiApp.Services;

public interface IProjectMemberService {
    Task<MemberResponseDto> AddMemberAsync(
        Guid projectId,
        AddMemberRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<List<MemberListItemResponseDto>> GetListAsync(
        Guid projectId,
        Guid actorId,
        CancellationToken cancellationToken
    );

    Task<ResetPasswordResponseDto> ResetPasswordAsync(
        Guid projectId,
        Guid memberId,
        Guid actorId,
        CancellationToken cancellationToken
    );
}