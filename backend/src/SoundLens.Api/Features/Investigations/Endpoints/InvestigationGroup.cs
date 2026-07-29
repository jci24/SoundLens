using FastEndpoints;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class InvestigationGroup : Group
{
    public InvestigationGroup()
    {
        Configure("investigations", endpoint =>
        {
            endpoint.AllowAnonymous();
            endpoint.Description(builder => builder.WithTags("Investigations"));
        });
    }
}
