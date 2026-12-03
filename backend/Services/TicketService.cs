using Microsoft.EntityFrameworkCore;
using WebApiApp.Data;
using WebApiApp.Data.Entities;
using WebApiApp.Exceptions;
using WebApiApp.Models;

namespace WebApiApp.Services;

public class TicketService : ITicketService {
    private readonly AppDbContext _context;
    private readonly ProjectAccessService _projectAccessService;
    private readonly TicketNumberGenerator _ticketNumberGenerator;
    private readonly INotificationWriter _notificationWriter;


    public TicketService(
        AppDbContext context,
        ProjectAccessService projectAccessService,
        TicketNumberGenerator ticketNumberGenerator,
        INotificationWriter notificationWriter
    ) {
        _context = context;
        _projectAccessService = projectAccessService;
        _ticketNumberGenerator = ticketNumberGenerator;
        _notificationWriter = notificationWriter;
    }


    public async Task<TicketResponseDto> CreateAsync(
        CreateTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var projectId = request.ProjectId
            ?? throw new TicketValidationException(new Dictionary<string, string> {
                ["project_id"] = "is required"
            });

        await _projectAccessService.EnsureRoleAsync(
            actorId,
            projectId,
            ProjectRole.TESTER,
            cancellationToken
        );

        var title = NormalizeRequired(request.Title, "title");
        var description = NormalizeRequired(request.Description, "description");
        var reproductionSteps = NormalizeRequired(request.ReproductionSteps, "reproduction_steps");

        if (request.ModuleId.HasValue) {
            var moduleExists = await _context.Modules
                .AsNoTracking()
                .AnyAsync(
                    module => module.Id == request.ModuleId.Value && module.ProjectId == projectId,
                    cancellationToken
                );

            if (!moduleExists) {
                throw new TicketValidationException(new Dictionary<string, string> {
                    ["module_id"] = "module does not exists or belong to the project"
                });
            }
        }

        var attachmentIds = request.AttachmentIds
            .Distinct()
            .ToList();

        if (attachmentIds.Count > 10) {
            throw new TicketValidationException(new Dictionary<string, string> {
                ["attachment_ids"] = "must contain at most 10 items"
            });
        }

        var now = DateTime.UtcNow;

        var attachments = await _context.Attachments
            .Where(attachment => attachmentIds.Contains(attachment.Id))
            .ToListAsync();

        var attachmentsAreInvalid = attachments.Count != attachmentIds.Count ||
            attachments.Any(attachment =>
                attachment.TicketId.HasValue ||
                attachment.UploadedById != actorId ||
                (attachment.ExpiresAt.HasValue && attachment.ExpiresAt.Value <= now)
            );

        if (attachmentsAreInvalid) {
            throw new TicketValidationException(new Dictionary<string, string> {
                ["attachment_ids"] = "attachments must be owned by the current user, temporary and not expired"
            });
        }

        var lead = await _context.ProjectMembers
            .AsNoTracking()
            .SingleAsync(member =>
                member.ProjectId == projectId && member.Role == ProjectRole.LEAD,
                cancellationToken
            );

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var number = await _ticketNumberGenerator.NextAsync(
            projectId,
            cancellationToken
        );

        var ticket = new TicketEntity {
            ProjectId = projectId,
            ModuleId = request.ModuleId,
            AuthorId = actorId,
            Number = number,
            Title = title,
            Description = description,
            ReproductionSteps = reproductionSteps,
            Priority = request.Priority ?? Priority.MEDIUM,
            Status = TicketStatus.NEW,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.Tickets.Add(ticket);

        _context.HistoryEntries.Add(new HistoryEntryEntity {
            Ticket = ticket,
            ChangedById = actorId,
            Field = "status",
            OldValue = null,
            NewValue = TicketStatus.NEW.ToString(),
            ChangedAt = now
        });

        foreach (var attachment in attachments) {
            attachment.TicketId = ticket.Id;
            attachment.ExpiresAt = null;
        }

        _notificationWriter.Add(
            recipientId: lead.UserId,
            eventType: EventType.TICKET_CREATED,
            text: $"Создан тикет №{number}: {title}",
            createdAt: now,
            ticketId: ticket.Id
        );

        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return new TicketResponseDto {
            Id = ticket.Id,
            ProjectId = ticket.ProjectId,
            Number = ticket.Number,
            AuthorId = ticket.AuthorId,
            AssigneeId = ticket.AssigneeId,
            ModuleId = ticket.ModuleId,
            DuplicateOfId = ticket.DuplicateOfId,
            Title = ticket.Title,
            Description = ticket.Description,
            ReproductionSteps = ticket.ReproductionSteps,
            Priority = ticket.Priority,
            Status = ticket.Status,
            Deadline = ticket.Deadline,
            PlanJustification = ticket.PlanJustification,
            FixedInVersion = ticket.FixedInVersion,
            FixLink = ticket.FixLink,
            RejectReason = ticket.RejectReason,
            CreatedAt = ticket.CreatedAt,
            UpdatedAt = ticket.UpdatedAt
        };

    }

    private static string NormalizeRequired(string? value, string fieldName) {
        if (string.IsNullOrWhiteSpace(value)) {
            throw new TicketValidationException(new Dictionary<string, string> {
                [fieldName] = "is required"
            });
        }

        return value.Trim();
    }
}