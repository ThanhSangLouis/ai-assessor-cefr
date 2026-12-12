// One typed way to call the backend (D115). Paths and request bodies come from
// src/api/schema.d.ts, which `npm run gen:api` generates from docs/sdd/api/openapi.json:
// an endpoint renamed or a body field changed on the Python side fails `tsc` here,
// at build time, instead of failing in the administrator's browser.
//
// The backend answers most admin calls with a plain dict, so the OpenAPI document
// says only "object" for the responses; their shapes are written out in types.ts.
import type { paths } from "./schema";
import type { Responses } from "./types";

type Method = "get" | "post" | "put" | "patch" | "delete";

/** Every path in the OpenAPI document that answers this method. */
export type PathFor<M extends Method> = {
  [P in keyof paths]: paths[P] extends Record<M, { responses: unknown }> ? P : never;
}[keyof paths];

/** The JSON body an operation takes, as the backend's Pydantic model declares it. */
export type BodyOf<P extends keyof paths, M extends Method> = paths[P][M] extends {
  requestBody: { content: { "application/json": infer B } };
}
  ? B
  : paths[P][M] extends { requestBody?: { content: { "application/json": infer B } } }
    ? B
    : never;

/** The {name} slots of a path, e.g. "/a/{account_id}" -> { account_id: string }. */
type Slots<P extends string> = P extends `${string}{${infer K}}${infer Rest}`
  ? { [key in K]: string } & Slots<Rest>
  : unknown;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** True when the message is the server's own sentence (FastAPI's `detail`). */
    readonly fromServer = false,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Fills the {name} slots of a path and appends a query string. */
export function buildUrl(path: string, slots?: Record<string, string>, query?: Record<string, string>): string {
  let url = path.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = slots?.[key];
    if (value === undefined) throw new Error(`missing path slot ${key} for ${path}`);
    return encodeURIComponent(value);
  });
  const q = new URLSearchParams(Object.entries(query ?? {}).filter(([, v]) => v !== ""));
  if ([...q].length) url += `?${q}`;
  return url;
}

// A 401 means the session ended: go to the login page and come back here after.
function leaveIfExpired(r: Response): boolean {
  if (r.status !== 401) return false;
  window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.hash)}`;
  return true;
}

async function callRaw<T>(method: Method, url: string, body?: unknown): Promise<{ data: T; headers: Headers }> {
  let r: Response;
  // A FormData body (a recording) goes as multipart: the browser writes its boundary.
  const form = body instanceof FormData;
  try {
    r = await fetch(url, {
      method: method.toUpperCase(),
      headers: body === undefined || form ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, "Không kết nối được máy chủ.");
  }
  if (leaveIfExpired(r)) throw new ApiError(401, "Phiên đăng nhập đã hết.");
  const data: unknown = await r.json().catch(() => ({}));
  if (!r.ok) {
    const detail = (data as { detail?: unknown }).detail;
    if (typeof detail === "string") throw new ApiError(r.status, detail, true);
    if (r.status === 429) throw new ApiError(429, "Thử quá nhiều lần. Hãy đợi một phút rồi thử lại.");
    throw new ApiError(r.status, `Thao tác không thành công (HTTP ${r.status}).`);
  }
  return { data: data as T, headers: r.headers };
}

async function call<T>(method: Method, url: string, body?: unknown): Promise<T> {
  return (await callRaw<T>(method, url, body)).data;
}

/** What a path answers for a method (types.ts Responses), `unknown` when not listed. */
export type ResponseOf<P, M extends Method> = P extends keyof Responses
  ? M extends keyof Responses[P]
    ? Responses[P][M]
    : unknown
  : unknown;

type Opts<P extends string> = keyof Slots<P> extends never
  ? { slots?: undefined; query?: Record<string, string> }
  : { slots: Slots<P>; query?: Record<string, string> };

export const api = {
  get<P extends PathFor<"get">>(path: P, opts?: Opts<P>): Promise<ResponseOf<P, "get">> {
    return call("get", buildUrl(path, opts?.slots as Record<string, string> | undefined, opts?.query));
  },
  post<P extends PathFor<"post">>(path: P, body?: BodyOf<P, "post">, opts?: Opts<P>): Promise<ResponseOf<P, "post">> {
    return call("post", buildUrl(path, opts?.slots as Record<string, string> | undefined), body ?? undefined);
  },
  put<P extends PathFor<"put">>(path: P, body: BodyOf<P, "put">, opts?: Opts<P>): Promise<ResponseOf<P, "put">> {
    return call("put", buildUrl(path, opts?.slots as Record<string, string> | undefined), body);
  },
  patch<P extends PathFor<"patch">>(path: P, body: BodyOf<P, "patch">, opts?: Opts<P>): Promise<ResponseOf<P, "patch">> {
    return call("patch", buildUrl(path, opts?.slots as Record<string, string> | undefined), body);
  },
  delete<P extends PathFor<"delete">>(path: P, opts?: Opts<P>): Promise<ResponseOf<P, "delete">> {
    return call("delete", buildUrl(path, opts?.slots as Record<string, string> | undefined));
  },
  /** A list and the `X-Total-Count` header that says how many there are in all (the queue is cut at its limit). */
  async getCounted<P extends PathFor<"get">>(path: P, opts?: Opts<P>): Promise<{ data: ResponseOf<P, "get">; total: number }> {
    const r = await callRaw<ResponseOf<P, "get">>("get", buildUrl(path, opts?.slots as Record<string, string> | undefined, opts?.query));
    return { data: r.data, total: Number(r.headers.get("X-Total-Count")) || 0 };
  },
  /** A multipart upload (a recording): the OpenAPI document types the path, the caller the form. */
  postForm<P extends PathFor<"post">>(path: P, form: FormData, opts?: Opts<P>): Promise<ResponseOf<P, "post">> {
    return call("post", buildUrl(path, opts?.slots as Record<string, string> | undefined), form);
  },
};

/** What a failed load says in its panel: who may see it, or what went wrong. */
export function explain(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return "Tài khoản của bạn không có quyền quản trị. Màn hình này chỉ dành cho vai trò admin.";
    if (error.fromServer) return error.message;
    if (error.status === 404) return "Máy chủ chưa có API cho phần này (HTTP 404). Vui lòng cập nhật phiên bản máy chủ.";
    return error.message;
  }
  return error instanceof Error ? error.message : "Không tải được dữ liệu.";
}
