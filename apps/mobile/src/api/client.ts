import {API_BASE_URL} from '../config';

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  token?: string | null;
  body?: Record<string, unknown>;
};

let onUnauthorized: (() => void) | null = null;

export const setOnUnauthorized = (handler: (() => void) | null) => {
  onUnauthorized = handler;
};

export const apiRequest = async <T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const url = `${API_BASE_URL}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    const detail =
      error instanceof Error ? error.message : 'Network request failed';
    console.error('[API] Network error', {url, detail});
    throw new Error(
      `Serveur inaccessible (${API_BASE_URL}). Démarrez l'API avec « npm run start:dev » à la racine du projet, puis vérifiez apiBaseUrl dans app.json.`,
    );
  }

  if (!response.ok) {
    if (response.status === 401 && onUnauthorized) {
      onUnauthorized();
      throw new Error('Session expired');
    }

    const errorText = await response.text();
    console.error('[API] Request failed', {
      url,
      status: response.status,
      body: options.body ?? null,
      errorText,
    });
    let message = errorText || `Request failed: ${response.status}`;
    try {
      const parsed = JSON.parse(errorText) as {message?: string | string[]};
      if (parsed.message) {
        message = Array.isArray(parsed.message)
          ? parsed.message.join(', ')
          : parsed.message;
      }
    } catch {
      // keep raw errorText
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
};
