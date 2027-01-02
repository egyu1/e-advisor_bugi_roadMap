"use client";

// 브라우저에서 우리 서버 API(/api/*)를 부르는 공통 함수와 훅.
// 응답 오류는 서버 형식 { error: { code, message, details? } } 을 ApiError 로 바꾼다.
import { useEffect, useState } from "react";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return new ApiError(0, "timeout", "응답이 늦어지고 있습니다. 잠시 후 다시 시도해 주세요.");
  }
  return new ApiError(0, "network", "서버에 연결하지 못했습니다. 연결 상태를 확인해 주세요.");
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; timeoutMs?: number; blob?: boolean } = {},
): Promise<T> {
  const { method = "GET", body, timeoutMs = 30000 } = options;
  const form = typeof FormData !== "undefined" && body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined || form ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw toApiError(error);
  }
  if (response.status === 204) return undefined as T;
  if (response.ok && options.blob) return (await response.blob()) as T;
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const e = result?.error;
    throw new ApiError(
      response.status,
      e?.code ?? "internal",
      e?.message ?? "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      e?.details,
    );
  }
  return result as T;
}

/** GET 요청 결과를 불러온다. path 가 null 이면 부르지 않는다. reload 로 다시 부른다. */
export function useApi<T>(path: string | null) {
  const [nonce, setNonce] = useState(0);
  const key = path === null ? null : `${path}#${nonce}`;
  const [state, setState] = useState<{ key: string | null; data?: T; error?: ApiError }>({ key: null });
  useEffect(() => {
    if (path === null) return;
    let alive = true;
    const current = `${path}#${nonce}`;
    api<T>(path).then(
      (data) => alive && setState({ key: current, data }),
      (error) => alive && setState((prev) => ({ key: current, data: prev.data, error: toApiError(error) })),
    );
    return () => {
      alive = false;
    };
  }, [path, nonce]);
  const loading = key !== null && state.key !== key;
  return {
    data: state.data,
    error: loading ? undefined : state.error,
    loading,
    reload: () => setNonce((n) => n + 1),
  };
}
