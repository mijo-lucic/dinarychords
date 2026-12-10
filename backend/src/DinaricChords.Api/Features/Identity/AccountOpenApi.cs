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
                Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT",
                Description = "Signed OpenIddict access token obtained through authorization code with PKCE."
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
            var metadata = context.Description.ActionDescriptor.EndpointMetadata;
            var optionalAccount = metadata.OfType<OptionalAccount>().Any();
            if (optionalAccount || metadata.OfType<IAuthorizeData>().Any())
            {
                operation.Security = [new OpenApiSecurityRequirement { [new("webSession", context.Document)] = [] }];
                if (operation.OperationId != "GetBrowserCsrf")
                {
                    operation.Security.Add(new OpenApiSecurityRequirement { [new("bearer", context.Document)] = [] });
                }
                if (optionalAccount) operation.Security.Add(new OpenApiSecurityRequirement());
            }
            return Task.CompletedTask;
        });
    }
}

internal sealed class OptionalAccount;
