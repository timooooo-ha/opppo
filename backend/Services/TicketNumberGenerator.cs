using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using WebApiApp.Data;
using WebApiApp.Exceptions;

namespace WebApiApp.Services;

public class TicketNumberGenerator {
    private readonly AppDbContext _context;

    public TicketNumberGenerator(
        AppDbContext context
    ) {
        _context = context;
    }

    public async Task<int> NextAsync(
        Guid projectId,
        CancellationToken cancellationToken
    ) {
        var transaction = _context.Database.CurrentTransaction ?? throw new InvalidOperationException(
                "Ticket number must be generated inside a transaction"
            );

        await using var command = _context.Database.GetDbConnection().CreateCommand();

        command.Transaction = transaction.GetDbTransaction();
        command.CommandText = """
            UPDATE "projects"
            SET "NextTicketNumber" = "NextTicketNumber" + 1
            WHERE "Id" = @projectId
            RETURNING "NextTicketNumber" - 1
        """;

        var parameter = command.CreateParameter();
        parameter.ParameterName = "projectId";
        parameter.Value = projectId;
        command.Parameters.Add(parameter);

        var result = await command.ExecuteScalarAsync(cancellationToken);

        if (result is null) {
            throw new ProjectNotFoundException();
        }

        return Convert.ToInt32(result);
    }

}