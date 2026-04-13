type ApiSuccess<T> = { success: true } & T;
type ApiError = { error: string; issues?: unknown };

export class ApiClientError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "ApiClientError";
  }
}

async function request<T extends object>(
  url: string,
  init: RequestInit = {},
): Promise<ApiSuccess<T>> {
  const res = await fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    ...init,
  });

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    // ignore parse errors; handled below
  }

  if (!res.ok) {
    const err = (payload as ApiError | null)?.error ?? `HTTP ${res.status}`;
    throw new ApiClientError(err, res.status);
  }

  return payload as ApiSuccess<T>;
}

export const api = {
  get<T extends object>(url: string) {
    return request<T>(url);
  },
  post<T extends object>(url: string, body?: unknown) {
    return request<T>(url, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  },
  patch<T extends object>(url: string, body?: unknown) {
    return request<T>(url, {
      method: "PATCH",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  },
  delete<T extends object>(url: string) {
    return request<T>(url, { method: "DELETE" });
  },
};
