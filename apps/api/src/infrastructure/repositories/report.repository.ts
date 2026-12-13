export interface ListingReport {
  id: string;
  userId: string;
  roomId: string;
  reason: string;
  createdAt: Date;
}

export interface ReportRules {
  /** Reports of the user created after this moment count towards the quota. */
  since: Date;
  max: number;
  /** Taken from the room's trustScore for an accepted report. */
  penalty: number;
}

export type ReportOutcome = "ACCEPTED" | "DUPLICATE" | "LIMIT" | "NOT_FOUND" | "RENTED";

export interface ReportRepository {
  /** Checks, stores and penalises as one step, also under concurrent requests. */
  submit(report: ListingReport, rules: ReportRules): Promise<ReportOutcome>;
}
