using System.Net.Mail;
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

        var titleExists = await _context.Tickets
            .AsNoTracking()
            .AnyAsync(
                ticket => ticket.ProjectId == projectId && ticket.Title == title,
                cancellationToken
            );

        if (titleExists) {
            throw new TicketConflictException(new Dictionary<string, string> {
                ["title"] = "ticket with this title already exists in this project"
            });
        }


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
            text: $"Создан тикет BUG-{number}: {title}",
            createdAt: now,
            ticketId: ticket.Id
        );

        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return MapToResponse(ticket);

    }

    public async Task<TicketResponseDto> UpdateAsync(
        Guid ticketId,
        UpdateTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var ticket = await _context.Tickets
            .Include(ticket => ticket.Attachments)
            .SingleOrDefaultAsync(
                ticket => ticket.Id == ticketId,
                cancellationToken);

        if (ticket is null) {
            throw new TicketNotFoundException();
        }

        await _projectAccessService.EnsureRoleAsync(
            actorId,
            ticket.ProjectId,
            ProjectRole.TESTER,
            cancellationToken
        );

        if (ticket.AuthorId != actorId) {
            throw new ProjectAccessDeniedException();
        }

        if (ticket.Status != TicketStatus.NEW) {
            throw new TicketConflictException(new Dictionary<string, string> {
                ["status"] = "ticket can be updated only in NEW status"
            });
        }

        var title = NormalizeRequired(request.Title, "title");
        var description = NormalizeRequired(request.Description, "description");
        var reproductionSteps = NormalizeRequired(request.ReproductionSteps, "reproduction_steps");

        var titleExists = await _context.Tickets
            .AsNoTracking()
            .AnyAsync(
                otherTicket => otherTicket.ProjectId == ticket.ProjectId && otherTicket.Id != ticket.Id && otherTicket.Title == title,
                cancellationToken
            );

        if (titleExists) {
            throw new TicketConflictException(new Dictionary<string, string> {
                ["title"] = "ticket with this title already exists in this project"
            });
        }

        var priority = request.Priority
            ?? throw new TicketValidationException(new Dictionary<string, string> {
                ["priority"] = "is required"
            });

        if (request.ModuleId.HasValue) {
            var moduleExists = await _context.Modules
                .AsNoTracking()
                .AnyAsync(
                    module => module.Id == request.ModuleId.Value && module.ProjectId == ticket.ProjectId,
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

        var existingAttachments = ticket.Attachments.ToList();
        var existingAttachmentIds = existingAttachments.
            Select(attachment => attachment.Id)
            .ToHashSet();

        var newAttachmentIds = attachmentIds
            .Where(id => !existingAttachmentIds.Contains(id))
            .ToList();

        var newAttachments = await _context.Attachments
            .Where(attachment => newAttachmentIds.Contains(attachment.Id))
            .ToListAsync();

        var newAttachmentsAreInvalid = newAttachments.Count != newAttachmentIds.Count ||
            newAttachments.Any(attachment =>
                attachment.TicketId.HasValue ||
                attachment.UploadedById != actorId ||
                (attachment.ExpiresAt.HasValue && attachment.ExpiresAt.Value <= now)
            );

        if (newAttachmentsAreInvalid) {
            throw new TicketValidationException(new Dictionary<string, string> {
                ["attachment_ids"] = "new attachments must be owned by the current user, temporary and not expired"
            });
        }

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var hasChanges = false;

        AddHistory(ticket, actorId, "title", ticket.Title, title, now, ref hasChanges);
        AddHistory(ticket, actorId, "description", ticket.Description, description, now, ref hasChanges);
        AddHistory(ticket, actorId, "reproduction_steps", ticket.ReproductionSteps, reproductionSteps, now, ref hasChanges);
        AddHistory(ticket, actorId, "module_id", ticket.ModuleId?.ToString(), request.ModuleId?.ToString(), now, ref hasChanges);
        AddHistory(ticket, actorId, "priority", ticket.Priority.ToString(), priority.ToString(), now, ref hasChanges);

        var oldAttachmentList = string.Join(
            ",",
            existingAttachmentIds.OrderBy(id => id)
        );

        var newAttachmentList = string.Join(
            ",",
            attachmentIds.OrderBy(id => id)
        );

        AddHistory(ticket, actorId, "attachments", oldAttachmentList, newAttachmentList, now, ref hasChanges);

        ticket.Title = title;
        ticket.Description = description;
        ticket.ReproductionSteps = reproductionSteps;
        ticket.ModuleId = request.ModuleId;
        ticket.Priority = priority;

        foreach (var attachment in existingAttachments) {
            if (!attachmentIds.Contains(attachment.Id)) {
                attachment.TicketId = null;
                attachment.ExpiresAt = now.AddHours(24);
            }
        }

        foreach (var attachment in newAttachments) {
            attachment.TicketId = ticket.Id;
            attachment.ExpiresAt = null;
        }

        if (hasChanges) {
            ticket.UpdatedAt = now;
        }

        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);


        return MapToResponse(ticket);
    }

    public async Task<TicketResponseDto> PlanAsync(
        Guid ticketId,
        PlanTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var ticket = await _context.Tickets
            .SingleOrDefaultAsync(
                ticket => ticket.Id == ticketId,
                cancellationToken);

        if (ticket is null) {
            throw new TicketNotFoundException();
        }

        await _projectAccessService.EnsureRoleAsync(
            actorId,
            ticket.ProjectId,
            ProjectRole.LEAD,
            cancellationToken
        );

        if (ticket.Status is not (TicketStatus.NEW or TicketStatus.ASSIGNED or TicketStatus.RETURNED)) {
            throw new TicketConflictException(new Dictionary<string, string> {
                ["status"] = "ticket can be planned only in NEW, ASSIGNED or RETURNED status"
            });
        }

        var assigneeId = request.AssigneeId
            ?? throw new TicketValidationException(new Dictionary<string, string> {
                ["assignee_id"] = "is required"
            });

        var deadline = request.Deadline
            ?? throw new TicketValidationException(new Dictionary<string, string> {
                ["deadline"] = "is required"
            });

        var priority = request.Priority
            ?? throw new TicketValidationException(new Dictionary<string, string> {
                ["priority"] = "is required"
            });

        var justification = NormalizeRequired(request.Justification, "justification");

        if (deadline.Kind != DateTimeKind.Utc) {
            throw new TicketValidationException(new Dictionary<string, string> {
                ["deadline"] = "must be in UTC"
            });
        }

        var now = DateTime.UtcNow;

        if (deadline < now) {
            throw new TicketValidationException(new Dictionary<string, string> {
                ["deadline"] = "must not be in the past"
            });
        }

        var assigneeMembership = await _projectAccessService.GetMembershipAsync(
            assigneeId,
            ticket.ProjectId,
            cancellationToken
        );

        if (assigneeMembership?.Role != ProjectRole.DEVELOPER) {
            throw new TicketValidationException(new Dictionary<string, string> {
                ["assignee_id"] = "must be a DEVELOPER member of the ticket project"
            });
        }

        var previousAssigneeId = ticket.AssigneeId;
        var nextStatus = ticket.Status == TicketStatus.NEW
            ? TicketStatus.ASSIGNED
            : ticket.Status;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var hasChanges = false;

        AddHistory(
            ticket,
            actorId,
            "assignee_id",
            ticket.AssigneeId?.ToString(),
            assigneeId.ToString(),
            now,
            ref hasChanges
        );

        AddHistory(
            ticket,
            actorId,
            "deadline",
            ticket.Deadline?.ToString("O"),
            deadline.ToString("O"),
            now,
            ref hasChanges
        );

        AddHistory(
            ticket,
            actorId,
            "priority",
            ticket.Priority.ToString(),
            priority.ToString(),
            now,
            ref hasChanges
        );

        AddHistory(
            ticket,
            actorId,
            "justification",
            ticket.PlanJustification,
            justification,
            now,
            ref hasChanges
        );

        AddHistory(
            ticket,
            actorId,
            "status",
            ticket.Status.ToString(),
            nextStatus.ToString(),
            now,
            ref hasChanges
        );

        ticket.AssigneeId = assigneeId;
        ticket.Deadline = deadline;
        ticket.Priority = priority;
        ticket.PlanJustification = justification;
        ticket.Status = nextStatus;

        if (hasChanges) {
            ticket.UpdatedAt = now;

            _notificationWriter.Add(
                recipientId: assigneeId,
                eventType: EventType.TICKET_ASSIGNED,
                text: $"Вам назначен тикет BUG-{ticket.Number}: {ticket.Title}",
                createdAt: now,
                ticketId: ticket.Id
            );

            if (previousAssigneeId.HasValue && previousAssigneeId.Value != assigneeId) {
                _notificationWriter.Add(
                    recipientId: previousAssigneeId.Value,
                    eventType: EventType.TICKET_ASSIGNED,
                    text: $"Тикет BUG-{ticket.Number} переназначен другому разработчику: {ticket.Title}",
                    createdAt: now,
                    ticketId: ticket.Id
                );
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return MapToResponse(ticket);
    }

    public async Task<TicketResponseDto> StartAsync(
        Guid ticketId,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var ticket = await _context.Tickets
            .SingleOrDefaultAsync(
                ticket => ticket.Id == ticketId,
                cancellationToken);

        if (ticket is null) {
            throw new TicketNotFoundException();
        }

        await _projectAccessService.EnsureRoleAsync(
            actorId,
            ticket.ProjectId,
            ProjectRole.DEVELOPER,
            cancellationToken
        );

        if (ticket.AssigneeId != actorId) {
            throw new ProjectAccessDeniedException();
        }

        if (ticket.Status is not (TicketStatus.ASSIGNED or TicketStatus.RETURNED)) {
            throw new TicketConflictException(new Dictionary<string, string> {
                ["status"] = "ticket can be started only in ASSIGNED or RETURNED status"
            });
        }

        var lead = await _context.ProjectMembers
            .AsNoTracking()
            .SingleAsync(member =>
                member.ProjectId == ticket.ProjectId && member.Role == ProjectRole.LEAD,
                cancellationToken
            );

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var hasChanges = false;

        AddHistory(
            ticket,
            actorId,
            "status",
            ticket.Status.ToString(),
            TicketStatus.IN_PROGRESS.ToString(),
            now,
            ref hasChanges
        );

        ticket.Status = TicketStatus.IN_PROGRESS;

        if (hasChanges) {
            ticket.UpdatedAt = now;

            _notificationWriter.Add(
                recipientId: lead.UserId,
                eventType: EventType.TICKET_IN_PROGRESS,
                text: $"Тикет BUG-{ticket.Number} взят в работу: {ticket.Title}",
                createdAt: now,
                ticketId: ticket.Id
            );

            _notificationWriter.Add(
               recipientId: ticket.AuthorId,
               eventType: EventType.TICKET_IN_PROGRESS,
               text: $"Тикет BUG-{ticket.Number} взят в работу: {ticket.Title}",
               createdAt: now,
               ticketId: ticket.Id
           );

        }

        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return MapToResponse(ticket);
    }

    public async Task<TicketResponseDto> MarkFixedAsync(
        Guid ticketId,
        MarkFixedRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var ticket = await _context.Tickets
            .Include(ticket => ticket.Project)
            .SingleOrDefaultAsync(
                ticket => ticket.Id == ticketId,
                cancellationToken);

        if (ticket is null) {
            throw new TicketNotFoundException();
        }

        await _projectAccessService.EnsureRoleAsync(
            actorId,
            ticket.ProjectId,
            ProjectRole.DEVELOPER,
            cancellationToken
        );

        if (ticket.AssigneeId != actorId) {
            throw new ProjectAccessDeniedException();
        }

        if (ticket.Status is not TicketStatus.IN_PROGRESS) {
            throw new TicketConflictException(new Dictionary<string, string> {
                ["status"] = "ticket can be marked fixed only in IN_PROGRESS status"
            });
        }

        var fixedInVersion = NormalizeRequired(request.FixedInVersion, "fixed_in_version");
        var fixLink = NormalizeRequired(request.FixLink, "fix_link");
        var note = string.IsNullOrWhiteSpace(request.Note)
            ? null
            : request.Note.Trim();

        var repositoryUrl = ticket.Project.RepositoryUrl.Trim().TrimEnd('/');
        var fixLinkPointsToRepository = fixLink.StartsWith(
            repositoryUrl + "/",
            StringComparison.OrdinalIgnoreCase
        );

        if (!fixLinkPointsToRepository) {
            throw new TicketValidationException(new Dictionary<string, string> {
                ["fix_link"] = $"must point to project repository: {repositoryUrl}"
            });
        }

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var hasChanges = false;

        AddHistory(
            ticket,
            actorId,
            "fixed_in_version",
            ticket.FixedInVersion,
            fixedInVersion,
            now,
            ref hasChanges
        );

        AddHistory(
            ticket,
            actorId,
            "fix_link",
            ticket.FixLink,
            fixLink,
            now,
            ref hasChanges
        );

        AddHistory(
            ticket,
            actorId,
            "status",
            ticket.Status.ToString(),
            TicketStatus.IN_REVIEW.ToString(),
            now,
            ref hasChanges
        );

        ticket.FixedInVersion = fixedInVersion;
        ticket.FixLink = fixLink;
        ticket.Status = TicketStatus.IN_REVIEW;

        if (note is not null) {
            _context.Comments.Add(new CommentEntity {
                Ticket = ticket,
                AuthorId = actorId,
                Text = note,
                Kind = CommentKind.FIX_NOTE,
                CreatedAt = now
            });
        }

        if (hasChanges) {
            ticket.UpdatedAt = now;

            _notificationWriter.Add(
                recipientId: ticket.AuthorId,
                eventType: EventType.TICKET_IN_REVIEW,
                text: $"Тикет BUG-{ticket.Number} отправлен на проверку: {ticket.Title}",
                createdAt: now,
                ticketId: ticket.Id
            );

        }

        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return MapToResponse(ticket);

    }

    public async Task<TicketResponseDto> VerifyAsync(
        Guid ticketId,
        VerifyTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var ticket = await _context.Tickets
            .SingleOrDefaultAsync(
                ticket => ticket.Id == ticketId,
                cancellationToken);

        if (ticket is null) {
            throw new TicketNotFoundException();
        }

        await _projectAccessService.EnsureRoleAsync(
            actorId,
            ticket.ProjectId,
            ProjectRole.TESTER,
            cancellationToken
        );

        if (ticket.Status is not TicketStatus.IN_REVIEW) {
            throw new TicketConflictException(new Dictionary<string, string> {
                ["status"] = "ticket can be verified only in IN_REVIEW status"
            });
        }

        var isApproved = request.IsApproved
            ?? throw new TicketValidationException(new Dictionary<string, string> {
                ["is_approved"] = "is required"
            });

        string? returnReason = null;

        if (!isApproved) {
            returnReason = NormalizeRequired(request.ReturnReason, "return_reason");
        }

        var nextStatus = isApproved
            ? TicketStatus.CLOSED
            : TicketStatus.RETURNED;

        var lead = await _context.ProjectMembers
            .AsNoTracking()
            .SingleAsync(member =>
                member.ProjectId == ticket.ProjectId && member.Role == ProjectRole.LEAD,
                cancellationToken
            );

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var hasChanges = false;

        AddHistory(
            ticket,
            actorId,
            "status",
            ticket.Status.ToString(),
            nextStatus.ToString(),
            now,
            ref hasChanges
        );

        ticket.Status = nextStatus;

        if (!isApproved) {
            _context.Comments.Add(new CommentEntity {
                Ticket = ticket,
                AuthorId = actorId,
                Text = returnReason!,
                Kind = CommentKind.RETURN_REASON,
                CreatedAt = now
            });
        }

        if (hasChanges) {
            ticket.UpdatedAt = now;

            if (isApproved) {
                _notificationWriter.Add(
                    recipientId: ticket.AssigneeId!.Value,
                    eventType: EventType.TICKET_CLOSED,
                    text: $"Тикет BUG-{ticket.Number} закрыт: {ticket.Title}",
                    createdAt: now,
                    ticketId: ticket.Id
                );

                _notificationWriter.Add(
                    recipientId: lead.UserId,
                    eventType: EventType.TICKET_CLOSED,
                    text: $"Тикет BUG-{ticket.Number} закрыт: {ticket.Title}",
                    createdAt: now,
                    ticketId: ticket.Id
                );
            }
            else {
                _notificationWriter.Add(
                    recipientId: ticket.AssigneeId!.Value,
                    eventType: EventType.TICKET_RETURNED,
                    text: $"Тикет BUG-{ticket.Number} возвращен на доработку: {ticket.Title}",
                    createdAt: now,
                    ticketId: ticket.Id
                );
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return MapToResponse(ticket);
    }

    public async Task<TicketResponseDto> RejectAsync(
        Guid ticketId,
        RejectTicketRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var ticket = await _context.Tickets
            .SingleOrDefaultAsync(
                ticket => ticket.Id == ticketId,
                cancellationToken);

        if (ticket is null) {
            throw new TicketNotFoundException();
        }

        await _projectAccessService.EnsureRoleAsync(
            actorId,
            ticket.ProjectId,
            ProjectRole.LEAD,
            cancellationToken
        );

        if (ticket.Status is not (TicketStatus.NEW or TicketStatus.ASSIGNED)) {
            throw new TicketConflictException(new Dictionary<string, string> {
                ["status"] = "ticket can be rejected only in NEW or ASSIGNED status"
            });
        }

        var rejectReason = request.Reason
            ?? throw new TicketValidationException(new Dictionary<string, string> {
                ["reason"] = "is required"
            });

        var comment = NormalizeRequired(request.Comment, "comment");

        Guid? duplicateOfId = null;

        if (rejectReason == RejectReason.DUPLICATE) {
            duplicateOfId = request.DuplicateOfId
                ?? throw new TicketValidationException(new Dictionary<string, string> {
                    ["duplicate_of_id"] = "is required when reason is DUPLICATE"
                });

            if (duplicateOfId.Value == ticket.Id) {
                throw new TicketValidationException(new Dictionary<string, string> {
                    ["duplicate_of_id"] = "must not reference the ticket itself"
                });
            }

            var duplicateExists = await _context.Tickets
                .AsNoTracking()
                .AnyAsync(originalTicket =>
                    originalTicket.ProjectId == ticket.ProjectId && originalTicket.Id == duplicateOfId.Value,
                    cancellationToken
                );

            if (!duplicateExists) {
                throw new TicketValidationException(new Dictionary<string, string> {
                    ["duplicate_of_id"] = "ticket was not found in this project"
                });
            }
        }

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var hasChanges = false;

        AddHistory(
            ticket,
            actorId,
            "reject_reason",
            ticket.RejectReason?.ToString(),
            rejectReason.ToString(),
            now,
            ref hasChanges
        );

        AddHistory(
            ticket,
            actorId,
            "duplicate_of_id",
            ticket.DuplicateOfId?.ToString(),
            duplicateOfId?.ToString(),
            now,
            ref hasChanges
        );

        AddHistory(
            ticket,
            actorId,
            "status",
            ticket.Status.ToString(),
            TicketStatus.REJECTED.ToString(),
            now,
            ref hasChanges
        );

        ticket.RejectReason = rejectReason;
        ticket.DuplicateOfId = duplicateOfId;
        ticket.Status = TicketStatus.REJECTED;

        _context.Comments.Add(new CommentEntity {
            Ticket = ticket,
            AuthorId = actorId,
            Text = comment,
            Kind = CommentKind.REJECT_REASON,
            CreatedAt = now
        });

        if (hasChanges) {
            ticket.UpdatedAt = now;

            _notificationWriter.Add(
                recipientId: ticket.AuthorId,
                eventType: EventType.TICKET_REJECTED,
                text: $"Тикет BUG-{ticket.Number} отклонен: {ticket.Title}",
                createdAt: now,
                ticketId: ticket.Id
            );

            if (ticket.AssigneeId.HasValue && ticket.AssigneeId.Value != ticket.AuthorId) {
                _notificationWriter.Add(
                    recipientId: ticket.AssigneeId.Value,
                    eventType: EventType.TICKET_REJECTED,
                    text: $"Тикет BUG-{ticket.Number} отклонен: {ticket.Title}",
                    createdAt: now,
                    ticketId: ticket.Id
                );
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return MapToResponse(ticket);

    }

    public async Task<CommentResponseDto> AddCommentAsync(
        Guid ticketId,
        AddCommentRequestDto request,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var ticket = await _context.Tickets
            .SingleOrDefaultAsync(
                ticket => ticket.Id == ticketId,
                cancellationToken);

        if (ticket is null) {
            throw new TicketNotFoundException();
        }

        await _projectAccessService.EnsureMemberAsync(
            actorId,
            ticket.ProjectId,
            cancellationToken
        );

        var text = NormalizeRequired(request.Text, "text");

        var authorFullName = await _context.Users
            .AsNoTracking()
            .Where(user => user.Id == actorId)
            .Select(user => user.FullName)
            .SingleAsync(cancellationToken);

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var comment = new CommentEntity {
            Ticket = ticket,
            AuthorId = actorId,
            Text = text,
            Kind = CommentKind.USER,
            CreatedAt = now
        };


        _context.Comments.Add(comment);

        var recipientIds = new List<Guid> {
            ticket.AuthorId
        };

        if (ticket.AssigneeId.HasValue) {
            recipientIds.Add(ticket.AssigneeId.Value);
        }

        foreach (var recipientId in recipientIds
            .Where(recipientId => recipientId != actorId)
            .Distinct()) {
            _notificationWriter.Add(
                recipientId: recipientId,
                eventType: EventType.COMMENT_ADDED,
                text: $"Новый комментарий к тикету BUG-{ticket.Number}: {ticket.Title}",
                createdAt: now,
                ticketId: ticket.Id
            );
        }

        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return new CommentResponseDto {
            Id = comment.Id,
            TicketId = comment.TicketId,
            AuthorId = comment.AuthorId,
            AuthorFullName = authorFullName,
            Text = comment.Text,
            Kind = comment.Kind,
            CreatedAt = comment.CreatedAt
        };
    }


    public async Task<TicketListResponseDto> GetListAsync(
        TicketFilterRequestDto filter,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var projectId = filter.ProjectId
            ?? throw new TicketValidationException(new Dictionary<string, string> {
                ["project_id"] = "is required"
            });

        await _projectAccessService.EnsureMemberAsync(
            actorId,
            projectId,
            cancellationToken
        );

        var query = _context.Tickets
            .AsNoTracking()
            .Where(ticket => ticket.ProjectId == projectId);

        if (filter.Status.HasValue) {
            query = query.Where(ticket => ticket.Status == filter.Status.Value);
        }

        if (filter.Priority.HasValue) {
            query = query.Where(ticket => ticket.Priority == filter.Priority.Value);
        }

        if (filter.AssigneeId.HasValue) {
            query = query.Where(ticket => ticket.AssigneeId == filter.AssigneeId.Value);
        }

        if (filter.ModuleId.HasValue) {
            query = query.Where(ticket => ticket.ModuleId == filter.ModuleId.Value);
        }

        var search = filter.Search?.Trim();

        if (!string.IsNullOrEmpty(search)) {
            var numberText = search.StartsWith("BUG-", StringComparison.OrdinalIgnoreCase)
                ? search[4..]
                : search;

            var hasNumber = int.TryParse(numberText, out var number);


            query = query.Where(ticket =>
                EF.Functions.ILike(
                    ticket.Title,
                    $"%{search}%"
                ) || (hasNumber && ticket.Number == number)
            );
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(ticket => ticket.UpdatedAt)
            .ThenByDescending(ticket => ticket.Id)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .Select(ticket => new TicketListItemResponseDto {
                Id = ticket.Id,
                ProjectId = ticket.ProjectId,
                Number = ticket.Number,
                Title = ticket.Title,
                Status = ticket.Status,
                Priority = ticket.Priority,
                AuthorId = ticket.AuthorId,
                AuthorFullName = ticket.Author.FullName,
                AssigneeId = ticket.AssigneeId,
                AssigneeFullName = ticket.Assignee != null
                    ? ticket.Assignee.FullName
                    : null,
                ModuleId = ticket.ModuleId,
                ModuleName = ticket.Module != null
                    ? ticket.Module.Name
                    : null,
                Deadline = ticket.Deadline,
                CreatedAt = ticket.CreatedAt,
                UpdatedAt = ticket.UpdatedAt
            })
            .ToListAsync(cancellationToken);

        return new TicketListResponseDto {
            TotalCount = totalCount,
            Page = filter.Page,
            PageSize = filter.PageSize,
            Items = items
        };
    }

    public async Task<TicketDetailsResponseDto> GetDetailsAsync(
        Guid ticketId,
        Guid actorId,
        CancellationToken cancellationToken
    ) {
        var ticket = await _context.Tickets
            .AsNoTracking()
            .Include(ticket => ticket.Author)
            .Include(ticket => ticket.Assignee)
            .Include(ticket => ticket.Module)
            .Include(ticket => ticket.Attachments)
            .Include(ticket => ticket.Comments)
                .ThenInclude(comment => comment.Author)
            .Include(ticket => ticket.History)
                .ThenInclude(entry => entry.ChangedBy)
            .AsSplitQuery()
            .SingleOrDefaultAsync(
                ticket => ticket.Id == ticketId,
                cancellationToken);

        if (ticket is null) {
            throw new TicketNotFoundException();
        }

        await _projectAccessService.EnsureMemberAsync(
            actorId,
            ticket.ProjectId,
            cancellationToken
        );

        return new TicketDetailsResponseDto {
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
            UpdatedAt = ticket.UpdatedAt,
            AuthorFullName = ticket.Author.FullName,
            AssigneeFullName = ticket.Assignee?.FullName,
            ModuleName = ticket.Module?.Name,
            Attachments = ticket.Attachments
                .OrderBy(attachment => attachment.UploadedAt)
                .ThenBy(attachment => attachment.Id)
                .Select(attachment => new AttachmentResponseDto {
                    Id = attachment.Id,
                    TicketId = attachment.TicketId,
                    UploadedById = attachment.UploadedById,
                    FileName = attachment.FileName,
                    MimeType = attachment.MimeType,
                    SizeBytes = attachment.SizeBytes,
                    UploadedAt = attachment.UploadedAt,
                    ExpiresAt = attachment.ExpiresAt
                })
                .ToList(),
            Comments = ticket.Comments
                .OrderBy(comment => comment.CreatedAt)
                .ThenBy(comment => comment.Id)
                .Select(comment => new CommentResponseDto {
                    Id = comment.Id,
                    TicketId = comment.TicketId,
                    AuthorId = comment.AuthorId,
                    AuthorFullName = comment.Author.FullName,
                    Text = comment.Text,
                    Kind = comment.Kind,
                    CreatedAt = comment.CreatedAt
                })
                .ToList(),
            History = ticket.History
                .OrderBy(entry => entry.ChangedAt)
                .ThenBy(entry => entry.Id)
                .Select(entry => new HistoryEntryResponseDto {
                    Id = entry.Id,
                    ChangedById = entry.ChangedById,
                    ChangedByFullName = entry.ChangedBy.FullName,
                    Field = entry.Field,
                    OldValue = entry.OldValue,
                    NewValue = entry.NewValue,
                    ChangedAt = entry.ChangedAt
                })
                .ToList()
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

    private static TicketResponseDto MapToResponse(TicketEntity ticket) {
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

    void AddHistory(TicketEntity ticket, Guid actorId, string field, string? oldValue, string? newValue, DateTime now, ref bool hasChanges) {
        if (oldValue == newValue) {
            return;
        }

        hasChanges = true;

        _context.HistoryEntries.Add(new HistoryEntryEntity {
            Ticket = ticket,
            ChangedById = actorId,
            Field = field,
            OldValue = oldValue,
            NewValue = newValue,
            ChangedAt = now
        });

    }
}