export class LeadershipNoteServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "LeadershipNoteServiceError";
    this.status = status;
    this.code = code;
  }
}

export function leadershipNoteOperationFailure(error: unknown): Response {
  if (error instanceof LeadershipNoteServiceError) {
    return Response.json(
      { success: false, code: error.code, message: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json(
    {
      success: false,
      code: "LEADERSHIP_NOTE_OPERATION_FAILED",
      message: "Catatan belum dapat diproses.",
    },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}
