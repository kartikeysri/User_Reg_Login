using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using AuthSystem.Contracts.Auth;
using AuthSystem.Data;
using AuthSystem.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace AuthSystem.Services;

public sealed class AuthService(ApplicationDbContext dbContext, IConfiguration configuration) : IAuthService
{
    public async Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken)
    {
        var errors = await ValidateRegistrationAsync(request, cancellationToken);
        if (errors.Count != 0)
        {
            return AuthResponse.Failure("Registration failed.", errors);
        }

        var user = new User
        {
            Name = request.Name.Trim(),
            Username = request.Username.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            Phone = request.Phone.Trim(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password)
        };

        dbContext.Users.Add(user);
        await dbContext.SaveChangesAsync(cancellationToken);

        return AuthResponse.SuccessResponse("Registration successful.");
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken)
    {
        var errors = ValidateLoginRequest(request);
        if (errors.Count != 0)
        {
            return AuthResponse.Failure("Login failed.", errors);
        }

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await dbContext.Users.FirstOrDefaultAsync(x => x.Email == normalizedEmail, cancellationToken);

        if (user is null)
        {
            return AuthResponse.Failure("Login failed.", new[] { "Email does not exist." });
        }

        var passwordMatches = BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash);
        if (!passwordMatches)
        {
            return AuthResponse.Failure("Login failed.", new[] { "Invalid email or password." });
        }

        var token = GenerateJwtToken(user);
        return AuthResponse.SuccessResponse("Login successful.", token);
    }

    private async Task<List<string>> ValidateRegistrationAsync(RegisterRequest request, CancellationToken cancellationToken)
    {
        var errors = new List<string>();

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            errors.Add("Name is required.");
        }

        if (string.IsNullOrWhiteSpace(request.Username))
        {
            errors.Add("Username is required.");
        }

        if (string.IsNullOrWhiteSpace(request.Email))
        {
            errors.Add("Email is required.");
        }
        else if (!request.Email.Contains('@'))
        {
            errors.Add("Email must contain @.");
        }

        if (string.IsNullOrWhiteSpace(request.Phone))
        {
            errors.Add("Phone is required.");
        }
        else if (!IsValidPhone(request.Phone))
        {
            errors.Add("Phone must follow CountryCode + PhoneNumber format, for example +14155550123.");
        }

        if (string.IsNullOrWhiteSpace(request.Password))
        {
            errors.Add("Password is required.");
        }
        else
        {
            if (request.Password.Length < 8)
            {
                errors.Add("Password must be at least 8 characters long.");
            }

            if (!request.Password.Any(char.IsUpper))
            {
                errors.Add("Password must contain at least one uppercase letter.");
            }

            if (!request.Password.Any(static c => !char.IsLetterOrDigit(c)))
            {
                errors.Add("Password must contain at least one special character.");
            }
        }

        if (string.IsNullOrWhiteSpace(request.ConfirmPassword))
        {
            errors.Add("ConfirmPassword is required.");
        }
        else if (request.Password != request.ConfirmPassword)
        {
            errors.Add("ConfirmPassword must match Password.");
        }

        var normalizedUsername = request.Username.Trim();
        var normalizedUsernameForComparison = normalizedUsername.ToLowerInvariant();
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        if (!string.IsNullOrWhiteSpace(normalizedUsername) &&
            await dbContext.Users.AnyAsync(
                x => x.Username.ToLower() == normalizedUsernameForComparison,
                cancellationToken))
        {
            errors.Add("Username is already taken.");
        }

        if (!string.IsNullOrWhiteSpace(normalizedEmail) &&
            await dbContext.Users.AnyAsync(x => x.Email == normalizedEmail, cancellationToken))
        {
            errors.Add("Email is already registered.");
        }

        return errors;
    }

    private static List<string> ValidateLoginRequest(LoginRequest request)
    {
        var errors = new List<string>();

        if (string.IsNullOrWhiteSpace(request.Email))
        {
            errors.Add("Email is required.");
        }

        if (string.IsNullOrWhiteSpace(request.Password))
        {
            errors.Add("Password is required.");
        }

        return errors;
    }

    private string GenerateJwtToken(User user)
    {
        var jwtSection = configuration.GetSection("Jwt");
        var key = jwtSection["Key"] ?? throw new InvalidOperationException("JWT key is missing.");
        var issuer = jwtSection["Issuer"];
        var audience = jwtSection["Audience"];
        var expiresInMinutes = int.TryParse(jwtSection["ExpiresInMinutes"], out var minutes) ? minutes : 60;

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email),
            new(JwtRegisteredClaimNames.UniqueName, user.Username),
            new("name", user.Name)
        };

        var signingCredentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
            SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(expiresInMinutes),
            signingCredentials: signingCredentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private static bool IsValidPhone(string phone)
    {
        if (!phone.StartsWith('+'))
        {
            return false;
        }

        return phone[1..].All(char.IsDigit) && phone.Length is >= 8 and <= 16;
    }
}
