// An error that carries an HTTP status code, e.g. new HttpError(409, "Email already registered").
// `headers` are optional extra response headers, e.g. { "Retry-After": "4" }.
export class HttpError extends Error {
  status: number;
  headers?: Record<string, string>;

  constructor(status: number, message: string, headers?: Record<string, string>) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}
