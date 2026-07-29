using System.Security.Cryptography;
using System.Text;

namespace SoundLens.Api.Features.Investigations.Common;

public static class InvestigationPlanFactory
{
    public const string Version = "investigation-plan-v1";
    public const string CapabilityId = "comparison_integrity";

    public static InvestigationPlan Create(GeneratedInvestigationPlan generated)
    {
        var canonical = string.Join('\n',
            $"version={Version}",
            $"objective={generated.Objective}",
            "step_id=step-1",
            $"title={generated.StepTitle}",
            $"purpose={generated.StepPurpose}",
            $"capability={CapabilityId}",
            "required_evidence=sample_rate,time_scope,signal_alignment,calibration_state,provenance",
            "completion=compatibility checks and limitations are available for engineer review",
            "cost=bounded",
            "requires_approval=true");
        var fingerprint = $"sha256:{Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(canonical)))}";

        return new InvestigationPlan(
            $"plan_v1_{fingerprint[7..31]}",
            Version,
            fingerprint,
            generated.Objective,
            [
                new InvestigationPlanStep(
                    "step-1",
                    1,
                    generated.StepTitle,
                    generated.StepPurpose,
                    CapabilityId,
                    "Comparison integrity",
                    ["sample_rate", "time_scope", "signal_alignment", "calibration_state", "provenance"],
                    ["Compatibility checks and limitations are available for engineer review."],
                    "bounded",
                    RequiresApproval: true)
            ]);
    }
}
