using DinaricChords.Api.Features.Identity;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.DependencyInjection;

namespace DinaricChords.IntegrationTests;

internal sealed class CatalogApiFactory(string connectionString, Dictionary<string, string?>? settings = null,
    Action<IServiceCollection>? configureTestServices = null)
    : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        if (settings?.ContainsKey("Identity:Enabled") == true)
        {
            builder.ConfigureTestServices(services =>
            {
                services.Configure<OpenIdConnectOptions>(IdentitySetup.WebOidc,
                    options => options.BackchannelHttpHandler = new BackchannelHandler(() => Server.CreateHandler()));
                configureTestServices?.Invoke(services);
            });
        }
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var values = settings is null ? new Dictionary<string, string?>() : new(settings);
        values["ConnectionStrings:DinaricChordsDb"] = connectionString;
        builder.ConfigureHostConfiguration(configuration => configuration.AddInMemoryCollection(values));
        return base.CreateHost(builder);
    }

    private sealed class BackchannelHandler(Func<HttpMessageHandler> createHandler) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            if (request.RequestUri?.Host != "localhost")
            {
                throw new InvalidOperationException("The test backchannel accepts loopback requests only.");
            }
            return SendToTestServerAsync(request, cancellationToken);
        }

        private async Task<HttpResponseMessage> SendToTestServerAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            using var client = new HttpMessageInvoker(createHandler());
            return await client.SendAsync(request, cancellationToken);
        }
    }
}
