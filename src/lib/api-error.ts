/** An API error: HTTP status, message and any per-field details. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
    public code?: string
  ) {
    super(message);
  }
}
