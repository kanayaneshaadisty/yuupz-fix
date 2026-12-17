export const LEADERSHIP_NOTE_STATUSES = ["open", "in_progress", "done"] as const;
export type LeadershipNoteStatus = (typeof LEADERSHIP_NOTE_STATUSES)[number];

export type LeadershipNote = {
  id: string;
  title: string;
  description: string;
  status: LeadershipNoteStatus;
  created_at: string;
  updated_at: string;
};

export type LeadershipNoteInput = {
  title: string;
  description: string;
  status: LeadershipNoteStatus;
};
