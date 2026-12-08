// Typed fetch layer over the FastAPI backend.
// Consumes VITE_API_BASE_URL / VITE_API_URL when configured, and falls back to
// relative "/api" (proxied by Vite dev server to the FastAPI backend on :8000).
const RAW_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/$/, "");
const RAW_V1_URL = (import.meta.env.VITE_API_URL || "").trim().replace(/\/$/, "");

export const API_ORIGIN = RAW_BASE_URL || (RAW_V1_URL ? RAW_V1_URL.replace(/\/api\/v1$/, "") : "");
const BASE = API_ORIGIN ? `${API_ORIGIN}/api` : "/api";
export const API_V1_BASE = RAW_V1_URL || (API_ORIGIN ? `${API_ORIGIN}/api/v1` : "/api/v1");

export class ApiError extends Error {
    status: number;
    body: unknown;

    constructor(status: number, body: unknown) {
        super(`request failed with ${status}`);
        this.name = "ApiError";
        this.status = status;
        this.body = body;
    }
}

export function errorMessage(err: unknown, fallback = "Something went wrong"): string {
    if (err instanceof ApiError && err.body && typeof err.body === "object") {
        const detail = (err.body as { detail?: unknown }).detail;
        if (typeof detail === "string") return detail;
        if (Array.isArray(detail) && detail.length > 0) {
            const first = detail[0] as { msg?: string };
            if (first?.msg) return first.msg;
        }
    }
    return err instanceof Error ? err.message : fallback;
}

type JsonBody = unknown;

async function request<T>(method: string, path: string, body?: JsonBody, base = BASE): Promise<T> {
    const res = await fetch(`${base}${path}`, {
        method,
        credentials: "include",
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new ApiError(res.status, errBody);
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
}

export const apiGet = <T>(path: string) => request<T>("GET", path);
export const apiPost = <T>(path: string, body?: JsonBody) => request<T>("POST", path, body ?? null);
export const apiPut = <T>(path: string, body?: JsonBody) => request<T>("PUT", path, body ?? null);
export const apiPatch = <T>(path: string, body?: JsonBody) => request<T>("PATCH", path, body ?? null);
export const apiDelete = <T>(path: string) => request<T>("DELETE", path);
export const apiV1Get = <T>(path: string) => request<T>("GET", path, undefined, API_V1_BASE);
export const apiV1Post = <T>(path: string, body?: JsonBody) => request<T>("POST", path, body ?? null, API_V1_BASE);

export function apiUrl(path: string): string {
    return `${BASE}${path}`;
}

export async function apiDownload(path: string, filename: string): Promise<void> {
    const res = await fetch(`${BASE}${path}`, { credentials: "include" });
    if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new ApiError(res.status, errBody);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

export async function apiStreamSse(
    path: string,
    body: JsonBody,
    onEvent: (data: { delta?: string; done?: boolean; session_id?: string; error?: string }) => void,
): Promise<void> {
    const res = await fetch(`${BASE}${path}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new ApiError(res.status, errBody);
    }
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";
        for (const chunk of lines) {
            const line = chunk.trim();
            if (!line.startsWith("data: ")) continue;
            const parsed = JSON.parse(line.slice(6));
            onEvent(parsed);
        }
    }
}
