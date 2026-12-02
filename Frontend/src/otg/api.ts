import type { OtgOverview, SemesterReport } from "./types.ts";

const deployedApi = "https://nimapara-ontime-graduation-otg.vercel.app";
const apiBase = import.meta.env.DEV
  ? ""
  : import.meta.env.VITE_API_BASE_URL || deployedApi;

async function readJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, { signal });
  const body: unknown = await response.json().catch(() => null);
  const message =
    body && typeof body === "object" && "message" in body && typeof body.message === "string"
      ? body.message
      : "The OTG service could not be reached.";

  if (!response.ok || !body || typeof body !== "object" || !("data" in body)) {
    throw new Error(message);
  }

  return body.data as T;
}

export function fetchOtgList(signal?: AbortSignal): Promise<OtgOverview> {
  return readJson<OtgOverview>("/api/otg/batches", signal);
}

export function fetchPreviousSemesters(year: string, signal?: AbortSignal): Promise<SemesterReport> {
  return readJson<SemesterReport>(`/api/otg/batches/${year}/semesters`, signal);
}
