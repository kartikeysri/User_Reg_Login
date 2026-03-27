using System.Diagnostics;
using System.Net.Sockets;

namespace AuthSystem.Services;

public sealed class FrontendDevServerHostedService(
    IWebHostEnvironment environment,
    IConfiguration configuration,
    ILogger<FrontendDevServerHostedService> logger) : IHostedService
{
    private Process? frontendProcess;
    private bool startedByThisService;

    public async Task StartAsync(CancellationToken cancellationToken)
    {
        if (!environment.IsDevelopment())
        {
            return;
        }

        var frontendPath = Path.Combine(environment.ContentRootPath, "frontend");
        if (!Directory.Exists(frontendPath))
        {
            logger.LogWarning("Frontend folder was not found at {FrontendPath}.", frontendPath);
            return;
        }

        var frontendOrigin = configuration["Frontend:Origin"] ?? "http://localhost:5173";
        if (!Uri.TryCreate(frontendOrigin, UriKind.Absolute, out var frontendUri))
        {
            logger.LogWarning("Frontend origin {FrontendOrigin} is invalid.", frontendOrigin);
            return;
        }

        if (await IsPortOpenAsync(frontendUri, cancellationToken))
        {
            logger.LogInformation("Frontend dev server is already running at {FrontendOrigin}.", frontendOrigin);
            return;
        }

        var command = OperatingSystem.IsWindows() ? "npm.cmd" : "npm";
        var startInfo = new ProcessStartInfo
        {
            FileName = command,
            Arguments = "run dev",
            WorkingDirectory = frontendPath,
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true
        };

        frontendProcess = new Process
        {
            StartInfo = startInfo,
            EnableRaisingEvents = true
        };

        frontendProcess.OutputDataReceived += (_, args) =>
        {
            if (!string.IsNullOrWhiteSpace(args.Data))
            {
                logger.LogInformation("[frontend] {Message}", args.Data);
            }
        };

        frontendProcess.ErrorDataReceived += (_, args) =>
        {
            if (!string.IsNullOrWhiteSpace(args.Data))
            {
                logger.LogWarning("[frontend] {Message}", args.Data);
            }
        };

        try
        {
            if (!frontendProcess.Start())
            {
                logger.LogWarning("Failed to start the frontend dev server process.");
                frontendProcess.Dispose();
                frontendProcess = null;
                return;
            }

            startedByThisService = true;
            frontendProcess.BeginOutputReadLine();
            frontendProcess.BeginErrorReadLine();

            for (var attempt = 0; attempt < 20; attempt++)
            {
                if (cancellationToken.IsCancellationRequested)
                {
                    break;
                }

                if (frontendProcess.HasExited)
                {
                    logger.LogWarning(
                        "Frontend dev server exited early with code {ExitCode}.",
                        frontendProcess.ExitCode);
                    return;
                }

                if (await IsPortOpenAsync(frontendUri, cancellationToken))
                {
                    logger.LogInformation("Frontend dev server started at {FrontendOrigin}.", frontendOrigin);
                    return;
                }

                await Task.Delay(TimeSpan.FromSeconds(1), cancellationToken);
            }

            logger.LogWarning("Frontend dev server process started, but the port did not open in time.");
        }
        catch (Exception exception)
        {
            logger.LogWarning(exception, "Unable to start the frontend dev server automatically.");
        }
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        if (!startedByThisService || frontendProcess is null)
        {
            return Task.CompletedTask;
        }

        try
        {
            if (!frontendProcess.HasExited)
            {
                frontendProcess.Kill(entireProcessTree: true);
                frontendProcess.WaitForExit(5000);
            }
        }
        catch (Exception exception)
        {
            logger.LogWarning(exception, "Unable to stop the frontend dev server cleanly.");
        }
        finally
        {
            frontendProcess.Dispose();
            frontendProcess = null;
        }

        return Task.CompletedTask;
    }

    private static async Task<bool> IsPortOpenAsync(Uri frontendUri, CancellationToken cancellationToken)
    {
        try
        {
            using var client = new TcpClient();
            await client.ConnectAsync(frontendUri.Host, frontendUri.Port, cancellationToken);
            return true;
        }
        catch
        {
            return false;
        }
    }
}
