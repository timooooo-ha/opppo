using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Amazon.S3;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using WebApiApp.Data;
using WebApiApp.Data.Entities;
using WebApiApp.Infrastructure;
using WebApiApp.Services;

namespace WebApiApp;

public class Program {
    public static async Task Main(string[] args) {
        var builder = WebApplication.CreateBuilder(args);

        var connection = builder.Configuration.GetConnectionString("DefaultConnection");

        builder.Services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(connection));

        builder.Services.AddScoped<IPasswordHasher<UserEntity>, PasswordHasher<UserEntity>>();
        builder.Services.AddScoped<ProjectAccessService>();
        builder.Services.AddScoped<UserAccountService>();
        builder.Services.AddScoped<INotificationWriter, NotificationWriter>();

        builder.Services.AddScoped<IAuthService, AuthService>();
        builder.Services.AddScoped<IProjectService, ProjectService>();
        builder.Services.AddScoped<IProjectMemberService, ProjectMemberService>();
        builder.Services.AddScoped<TicketNumberGenerator>();
        builder.Services.AddScoped<ITicketService, TicketService>();
        builder.Services.AddScoped<INotificationService, NotificationService>();
        builder.Services.AddScoped<IAttachmentService, AttachmentService>();

        builder.Services.AddHostedService<AttachmentCleanupService>();

        builder.Services.AddScoped<DatabaseInitializer>();

        builder.Services.Configure<S3Options>(
            builder.Configuration.GetSection("S3")
        );
        builder.Services.AddSingleton<IAmazonS3>(serviceProvider => {
            var options = serviceProvider
                .GetRequiredService<IOptions<S3Options>>()
                .Value;

            var config = new AmazonS3Config {
                ServiceURL = options.ServiceUrl,
                ForcePathStyle = true,
                AuthenticationRegion = options.Region
            };

            return new AmazonS3Client(
                options.AccessKey,
                options.SecretKey,
                config
            );
        });
        builder.Services.AddSingleton<IFileStorage, S3FileStorage>();

        var jwtSecretKey = builder.Configuration["Jwt:SecretKey"]
            ?? throw new InvalidOperationException("Jwt:SecretKey is not configured");

        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options => {
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters {
                    ValidateIssuer = true,
                    ValidIssuer = builder.Configuration["Jwt:Issuer"],
                    ValidateAudience = true,
                    ValidAudience = builder.Configuration["Jwt:Audience"],
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(
                        Encoding.UTF8.GetBytes(jwtSecretKey)),
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero
                };
            });

        builder.Services.AddAuthorization();

        builder.Services.AddControllers()
            .AddJsonOptions(options => {
                options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
                options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
                options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower;
            });

        builder.Services.Configure<ApiBehaviorOptions>(options => {
            options.InvalidModelStateResponseFactory = context => {
                var errors = new Dictionary<string, string>();

                foreach (var (key, entry) in context.ModelState) {
                    if (entry.Errors.Count == 0 || key == "request") {
                        continue;
                    }

                    var normalizedKey = key.StartsWith("$.")
                        ? key[2..]
                        : key;

                    var fieldName = JsonNamingPolicy.SnakeCaseLower.ConvertName(normalizedKey);

                    var errorMessage = entry.Errors
                        .Where(error => error.Exception is null)
                        .Select(error => error.ErrorMessage)
                        .FirstOrDefault(message => !string.IsNullOrWhiteSpace(message))
                        ?? "invalid value";

                    errors[fieldName] = errorMessage;
                }

                if (errors.Count == 0) {
                    errors["body"] = "invalid value";
                }

                return new BadRequestObjectResult(errors);
            };
        });

        builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
            policy.WithOrigins(
                "http://127.0.0.1:3000",
                "http://localhost:3000",
                "http://127.0.0.1:5500",
                "http://localhost:5500")
            .AllowAnyHeader()
            .AllowAnyMethod()
        ));

        var app = builder.Build();

        app.UseCors();

        await using (var scope = app.Services.CreateAsyncScope()) {
            var initializer = scope.ServiceProvider.GetRequiredService<DatabaseInitializer>();
            await initializer.InitializeAsync();
        }

        app.UseAuthentication();
        app.UseAuthorization();

        app.MapControllers();

        await app.RunAsync();
    }
}
