# BioSentinel — Health Signal Agent

> **UnivaBio** — $35,845 · **Deadline Oct 6, 2026** · 155 participants ($231/head — best EV!) · Health/social-good · Online
> Submission: https://univabio.devpost.com/

**One-liner:** Early-warning health agent that watches wearable/FHIR time-series, prices anomaly risk via Φ-ensemble, and fires alerts when vitals drift from baseline — same engine that prices trading markets, reframed for health.

## Why this wins UnivaBio (health framing)
Same 3-model ensemble, new underlying:

| Trading (predictrader) | Health (bio-sentinel) |
|---|---|
| spot price | heart rate / SpO2 / glucose stream |
| reference strike | patient baseline |
| staleness detector | drift detector (vitals vs baseline divergence) |
| IOC cross | alert dispatch (push/webhook) |

Judging = social-good + technical. Health agent with live signals + explainable Φ score beats generic chatbot.

## Architecture (fork, 90% reused)

```
Wearable/FHIR API → SpotHistory (vol + momentum on vitals)
                → ensembleSignal → risk band → alert dispatch
Dashboard: patient-signal view (same Next.js cards, rethemed)
```

Ensemble unchanged: Strike Φ + momentum tilt + drift detector. `lib/oracle.ts` is **untouched**; `lib/health-oracle.ts` is a pure adapter layer on top of it:

| health-oracle export | role |
|---|---|
| `fromFhirObservation` / `fromWearableReading` | normalize FHIR R4 Observation + wearable webhooks → `VitalSample` |
| `VitalsHistory` | wraps the same `SpotHistory` class (log-return vol works unchanged on positive vitals) |
| `scoreVital` | `estimateStrikeFair` (value vs baseline) + `estimateMomentumFair` (drift) + `stalenessScore` (divergence) → two-sided `riskScore` |
| `VITAL_SPEC` | LOINC codes + clinical ranges; out-of-range hard-overrides risk to CRITICAL |
| `mockVitalStream` / `fetchVitals` | deterministic offline demo feed; real FHIR query used when `HEALTH_API_URL` is set |

Bands: NORMAL → WATCH (MONITOR) → ELEVATED (ALERT) → CRITICAL (ESCALATE).

## Quickstart

```bash
npm install
cp .env.example .env
# HEALTH_API_URL=https://mock-health-api.local  # mock for demo
npm run bot:dry
npm run dev
```

## Demo & Deploy
- Reuse Vercel deploy, retheme dashboard copy: "Patient" instead of "Market"
- 2-min demo: show vitals stream → risk score → alert

## Submission Checklist (UnivaBio Oct 6)
- [x] Health adapter added (`lib/health-oracle.ts` — wearable/FHIR → SpotHistory, mock feed, trading core untouched)
- [x] Retheme dashboard copy (`app/page.tsx`)
- [ ] Deploy Vercel preview
- [ ] Submit https://univabio.devpost.com/

---
*Forked from predictrader-ai. Long runway Oct 6 — bake properly. See /tmp/hackathon-factory/submissions/02-univabio.md*
