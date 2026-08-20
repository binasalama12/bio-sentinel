import { NextResponse } from "next/server";
import { mockVitalStream, buildHistory, scoreVital, VITAL_SPEC, type VitalKind, type HealthRisk } from "../../../lib/health-oracle";

export const dynamic = "force-dynamic";

const KINDS: VitalKind[] = ["HR", "SPO2", "GLUCOSE"];
const PATIENTS = ["P-001", "P-002"];

/**
 * Health signal feed — synthetic (deterministic mock).
 * dataSource: "synthetic" always emitted so no consumer can present seed data as live vitals.
 * Swap mockVitalStream for fetchVitals(apiUrl) when HEALTH_API_URL is set for a real demo.
 *
 * GET /api/signals
 */
export async function GET() {
  const risks: HealthRisk[] = [];
  for (const pid of PATIENTS) {
    for (const kind of KINDS) {
      const anomalyAt = pid === "P-002" && kind === "GLUCOSE" ? 0.5 : pid === "P-001" && kind === "HR" ? 0.55 : null;
      const samples = mockVitalStream({ patientId: pid, kind, count: 60, seed: pid.charCodeAt(2) + kind.charCodeAt(0), anomalyAt, anomalyMagnitude: 0.28 });
      const vh = buildHistory(pid, kind, samples);
      const r = scoreVital(vh);
      if (r) risks.push(r);
    }
  }
  return NextResponse.json({
    dataSource: "synthetic",
    note: "Seed values from VITAL_SPEC normal bands. Swap mockVitalStream for FHIR/wearable feed.",
    generatedAt: new Date().toISOString(),
    risks,
  });
}
