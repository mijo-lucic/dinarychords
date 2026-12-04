using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace DinaricChords.Api.Features.Identity;

internal static class AccountOpenApi
{
    internal static void Describe(OpenApiOptions options)
    {
        options.AddDocumentTransformer((document, _, _) =>
        {
            document.Components ??= new OpenApiComponents();
            document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
            document.Components.SecuritySchemes["bearer"] = new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http, Scheme = "bearer", Description = "OpenIddict access token for the native client."
            };
            document.Components.SecuritySchemes["webSession"] = new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.ApiKey, In = ParameterLocation.Cookie, Name = "__Host-dc-web",
                Description = "Web session issued after OIDC sign-in. Mutations require the X-CSRF-TOKEN header."
            };
            return Task.CompletedTask;
        });
        options.AddOperationTransformer((operation, context, _) =>
        {
            if (context.Description.ActionDescriptor.EndpointMetadata.OfType<IAuthorizeData>().Any())
            {
                operation.Security = [new OpenApiSecurityRequirement { [new("webSession", context.Document)] = [] }];
                if (operation.OperationId != "GetBrowserCsrf")
                {
                    operation.Security.Add(new OpenApiSecurityRequirement { [new("bearer", context.Document)] = [] });
                }
            }
            return Task.CompletedTask;
        });
    }
}
