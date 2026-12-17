/** Shape the admin UI works with — dates arrive from the API as ISO strings. */
export type ComplaintRecord = {
  id: string;
  studentName: string;
  mentorName: string;
  /** Null on complaints filed before this field was added to the form. */
  headMentorName: string | null;
  complaint: string;
  isResolved: boolean;
  createdAt: string;
  resolvedAt: string | null;
};

export type ComplaintStats = {
  total: number;
  pending: number;
  resolved: number;
};

export type AdminComplaintsResponse = {
  complaints: ComplaintRecord[];
  stats: ComplaintStats;
};
