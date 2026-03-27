namespace AuthSystem.Contracts.Auth;

public sealed class AuthResponse
{
    public bool Success { get; init; }
    public string Message { get; init; } = string.Empty;
    public string? Token { get; init; }
    public IReadOnlyCollection<string> Errors { get; init; } = Array.Empty<string>();

    public static AuthResponse Failure(string message, IEnumerable<string> errors) =>
        new()
        {
            Success = false,
            Message = message,
            Errors = errors.ToArray()
        };

    public static AuthResponse SuccessResponse(string message, string? token = null) =>
        new()
        {
            Success = true,
            Message = message,
            Token = token
        };
}
