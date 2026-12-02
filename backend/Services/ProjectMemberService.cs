using Microsoft.EntityFrameworkCore;
using WebApiApp.Data;
using WebApiApp.Data.Entities;
using WebApiApp.Exceptions;
using WebApiApp.Models;

namespace WebApiApp.Services;

public class ProjectMemberService : IProjectMemberService {
    private readonly AppDbContext _context;
    private readonly ProjectAccessService _projectAccessService;
    private readonly UserAccountService _userAccountService;
    private readonly INotificationWriter _notificationWriter;

    public ProjectMemberService(
       AppDbContext context,
       ProjectAccessService projectAccessService,
       UserAccountService userAccountService,
       INotificationWriter notificationWriter
    ) {
        _context = context;
        _projectAccessService = projectAccessService;
        _userAccountService = userAccountService;
        _notificationWriter = notificationWriter;
    }


    public async Task<MemberResponseDto> AddMemberAsync(
        Guid projectId,
        AddMemberRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        if (request.Role != ProjectRole.DEVELOPER &&
        request.Role != ProjectRole.TESTER) {
            throw new ProjectMemberValidationException(new Dictionary<string, string> {
                ["role"] = "must be DEVELOPER or TESTER"
            });
        }

        var role = request.Role.Value;

        await _projectAccessService.EnsureRoleAsync(
            actorId,
            projectId,
            ProjectRole.LEAD,
            cancellationToken
        );

        var project = await _context.Projects
            .AsNoTracking()
            .SingleAsync(project => project.Id == projectId, cancellationToken);

        var email = request.Email.Trim().ToLowerInvariant();

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var user = await _context.Users
            .SingleOrDefaultAsync(user => user.Email == email, cancellationToken);

        string? temporaryPassword = null;

        if (user is null) {
            var fullName = request.FullName?.Trim();

            if (string.IsNullOrWhiteSpace(fullName)) {
                throw new ProjectMemberValidationException(new Dictionary<string, string> {
                    ["full_name"] = "is required for a new user"
                });
            }

            var newUserResult = await _userAccountService.CreateUserAsync(
                fullName,
                email,
                cancellationToken
            );

            user = newUserResult.User;
            temporaryPassword = newUserResult.TemporaryPassword;
        }
        else {
            var membershipExists = await _context.ProjectMembers
                .AsNoTracking()
                .AnyAsync(
                    member => member.ProjectId == projectId && member.UserId == user.Id,
                    cancellationToken
                );

            if (membershipExists) {
                throw new ProjectConflictException(new Dictionary<string, string> {
                    ["email"] = "this user is already a member of the project"
                });
            }
        }

        var now = DateTime.UtcNow;
        var member = new ProjectMemberEntity {
            ProjectId = projectId,
            UserId = user.Id,
            Role = role,
            AddedAt = now
        };

        _context.ProjectMembers.Add(member);

        _notificationWriter.Add(
            recipientId: user.Id,
            eventType: EventType.ADDED_TO_PROJECT,
            text: $"Вы добавлены в проект '{project.Name}' с ролью: {GetRoleDisplayName(role)}",
            createdAt: now,
            projectId: projectId
        );

        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return new MemberResponseDto {
            Id = member.Id,
            ProjectId = member.ProjectId,
            UserId = member.UserId,
            FullName = user.FullName,
            Email = user.Email,
            Role = member.Role,
            AddedAt = member.AddedAt,
            MustChangePassword = user.MustChangePassword,
            TemporaryPassword = temporaryPassword
        };

    }

    public async Task<List<MemberListItemResponseDto>> GetListAsync(
        Guid projectId,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        await _projectAccessService.EnsureMemberAsync(
            actorId,
            projectId,
            cancellationToken
        );

        return await _context.ProjectMembers
            .AsNoTracking()
            .Where(member => member.ProjectId == projectId)
            .OrderBy(member => member.User.FullName)
            .ThenBy(member => member.Id)
            .Select(member => new MemberListItemResponseDto {
                Id = member.Id,
                ProjectId = member.ProjectId,
                UserId = member.UserId,
                FullName = member.User.FullName,
                Email = member.User.Email,
                Role = member.Role,
                AddedAt = member.AddedAt
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<ResetPasswordResponseDto> ResetPasswordAsync(
        Guid projectId,
        Guid memberId,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        await _projectAccessService.EnsureRoleAsync(
            actorId,
            projectId,
            ProjectRole.LEAD,
            cancellationToken
        );

        var member = await _context.ProjectMembers
            .AsNoTracking()
            .SingleOrDefaultAsync(member => member.Id == memberId && member.ProjectId == projectId);

        if (member is null) {
            throw new ProjectMemberNotFoundException();
        }

        var temporaryPassword = await _userAccountService.ResetPasswordAsync(
            member.UserId,
            cancellationToken
        );

        await _context.SaveChangesAsync(cancellationToken);

        return new ResetPasswordResponseDto {
            TemporaryPassword = temporaryPassword
        };
    }
    private static string GetRoleDisplayName(ProjectRole role) {
        return role switch {
            ProjectRole.DEVELOPER => "Разработчик",
            ProjectRole.TESTER => "Тестировщик",
            _ => throw new ArgumentOutOfRangeException(nameof(role))
        };
    }
}