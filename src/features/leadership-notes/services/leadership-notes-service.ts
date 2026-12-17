import { requestApi } from "@/lib/api-client";
import type { LeadershipNote, LeadershipNoteInput } from "@/features/leadership-notes/types";

const endpoint = "/api/leadership/notes";

export async function listLeadershipNotes(): Promise<LeadershipNote[]> {
  return (await requestApi<LeadershipNote[]>(endpoint)).data;
}

export async function createLeadershipNote(
  input: LeadershipNoteInput,
): Promise<LeadershipNote> {
  return (
    await requestApi<LeadershipNote>(endpoint, { method: "POST", body: JSON.stringify(input) })
  ).data;
}

export async function updateLeadershipNote(
  id: string,
  input: LeadershipNoteInput,
): Promise<LeadershipNote> {
  return (
    await requestApi<LeadershipNote>(`${endpoint}/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    })
  ).data;
}

export async function deleteLeadershipNote(id: string): Promise<void> {
  await requestApi(`${endpoint}/${encodeURIComponent(id)}`, { method: "DELETE" });
}
