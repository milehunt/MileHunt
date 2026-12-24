const RAW_API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
export const API_BASE_URL = RAW_API_BASE.replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipUnauthorizedHandler?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { body, headers, skipUnauthorizedHandler, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const finalHeaders = new Headers(headers);
  if (body !== undefined && !isFormData && !finalHeaders.has('Content-Type')) {
    finalHeaders.set('Content-Type', 'application/json');
  }

  const response = await fetch(resolveApiUrl(path), {
    ...rest,
    headers: finalHeaders,
    credentials: 'include',
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
  });

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const errObj = payload?.error as
      | { code?: string; message?: string; details?: unknown }
      | undefined;
    const code = errObj?.code ?? `HTTP_${response.status}`;
    const message =
      errObj?.message ??
      (response.status === 404 && !API_BASE_URL && path.startsWith('/api/')
        ? 'API URL is not configured (set VITE_API_URL to your backend URL and redeploy).'
        : response.status === 401
          ? 'Please log in to continue.'
          : response.status === 403
            ? 'You do not have permission to perform this action.'
            : `Request failed (${response.status})`);

    if (response.status === 401 && !skipUnauthorizedHandler) {
      console.warn(`[api] 401 Unauthorized on ${path} (${code}): ${message}`);
      unauthorizedHandler?.();
    }

    throw new ApiError(response.status, code, message, errObj?.details);
  }

  if (response.status !== 204 && !isJson) {
    throw new ApiError(
      response.status,
      'INVALID_API_RESPONSE',
      !API_BASE_URL && path.startsWith('/api/')
        ? 'Backend API URL is not configured. Set VITE_API_URL to your Render backend URL and redeploy the frontend.'
        : 'Unexpected non-JSON response from API. Check that VITE_API_URL points to your backend service.'
    );
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};
