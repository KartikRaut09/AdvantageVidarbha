export const INDUSTRIAL_CLUSTERS = {
  "Hingna MIDC": {
    label: "Hingna MIDC",
    lat: 21.0978,
    lng: 78.9839,
    description: "Engineering, fabrication & auto-ancillary cluster",
  },
  "Butibori MIDC": {
    label: "Butibori MIDC",
    lat: 20.9235,
    lng: 78.9978,
    description: "Textiles, heavy manufacturing & process plants",
  },
  Kalmeshwar: {
    label: "Kalmeshwar",
    lat: 21.2314,
    lng: 78.9182,
    description: "Agro-processing, steel & packaging units",
  },
  MIHAN: {
    label: "MIHAN",
    lat: 21.0609,
    lng: 79.0488,
    description: "Logistics, MRO & precision electronics zone",
  },
} as const;

export type IndustrialCluster = keyof typeof INDUSTRIAL_CLUSTERS;

export const RANKING_WEIGHTS = {
  matchQuality: 0.45,
  distance: 0.25,
  supplierTrust: 0.15,
  freshness: 0.15,
} as const;

export const MATCH_QUALITY_SCORES = {
  exact: 100,
  substitute: 70,
  fuzzyMin: 40,
  fuzzyMax: 60,
} as const;

export const URGENCY_CONFIG = {
  line_down: {
    label: "Line Down (Critical)",
    initialRadiusKm: 10,
    escalatedRadiusKm: 25,
    maxAlerts: 8,
    escalationMinutes: 15,
  },
  urgent: {
    label: "Urgent (Same Shift)",
    initialRadiusKm: 15,
    escalatedRadiusKm: 30,
    maxAlerts: 5,
    escalationMinutes: 45,
  },
  routine: {
    label: "Routine (Planned)",
    initialRadiusKm: 25,
    escalatedRadiusKm: 40,
    maxAlerts: 3,
    escalationMinutes: 120,
  },
} as const;

export type RequestUrgency = keyof typeof URGENCY_CONFIG;

export const SCORING_CONFIG = {
  /** Stock older than this many days decays to 0 freshness score */
  freshnessMaxDays: 30,
  /** Missing optional fields (brand/price) apply a small non-blocking penalty */
  missingFieldPenaltyPoints: 4,
  /** Average industrial road speed in MIDC corridors for ETA estimates */
  averageSpeedKmh: 26,
  /** Minimum pickup prep buffer added to transit ETA */
  pickupPrepMinutes: 10,
  /** AI extraction rows below this confidence require human confirmation */
  reviewConfidenceThreshold: 0.8,
  /** Transparent assumption shown on UI & dashboard for hourly downtime savings */
  defaultDowntimeCostPerHourInr: 15000,
  /** Baseline hours typically lost waiting for traditional distributor calls */
  traditionalBaselineMatchHours: 18,
} as const;

export const SIMULATION_DISCLOSURES = {
  demoDataNotice:
    "Simulated cluster dataset (Hingna MIDC, Butibori MIDC, Kalmeshwar, MIHAN) for Round 1 prototype verification.",
  alertsAndRiderNotice:
    "WhatsApp alerts and rider dispatch are simulated in this prototype; self-pickup is active by default.",
  downtimeAssumptionNotice:
    "Downtime cost savings use an explicit configurable assumption (default ₹15,000/hr).",
} as const;
