// An error that carries an HTTP status code, e.g. new HttpError(409, "Email already registered").
export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
