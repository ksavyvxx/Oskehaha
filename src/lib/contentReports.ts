import { getSupabaseClient, supabaseConfigured } from "@/lib/supabase";
import { uid } from "@/lib/utils";

export const reportReasons = [
  ["address", "Неверный адрес или точка"],
  ["closed", "Место закрыто или событие отменено"],
  ["schedule", "Устаревшее расписание"],
  ["other", "Другая ошибка"],
] as const;

type ReportReason = (typeof reportReasons)[number][0];
export type ReportTarget = { kind: "place" | "event"; id: string; name: string };
export type ReportDecision = "resolved" | "dismissed";

interface ContentReport {
  id: string;
  target_kind: ReportTarget["kind"];
  target_id: string;
  target_name: string;
  reason: ReportReason;
  details: string;
  created_at: string;
}

interface LocalReport extends ContentReport {
  reporter: string;
  status: ReportDecision | "pending";
}

interface LocalQueue {
  reports: LocalReport[];
  checks: Record<string, string>;
}

const storageKey = "oskemen-content-reports-v1";

export function clearLocalContentReports() {
  localStorage.removeItem(storageKey);
}

export function reportMode(user: { isSupabase?: boolean } | null) {
  return supabaseConfigured && (user === null || Boolean(user.isSupabase)) ? "shared" : "local";
}

function readLocalQueue(): LocalQueue {
  const saved = localStorage.getItem(storageKey);
  return saved ? JSON.parse(saved) as LocalQueue : { reports: [], checks: {} };
}

async function reportsClient() {
  const client = await getSupabaseClient();
  if (!client) throw new Error("Reports backend unavailable");
  return client;
}

export async function submitContentReport(
  target: ReportTarget,
  reason: ReportReason,
  details: string,
  user: { id: string; isSupabase?: boolean },
): Promise<"saved" | "duplicate" | "limit"> {
  if (reportMode(user) === "shared") {
    const client = await reportsClient();
    const { data, error } = await client.rpc("submit_content_report", {
      p_kind: target.kind,
      p_id: target.id,
      p_name: target.name,
      p_reason: reason,
      p_details: details.trim(),
    });
    if (error) throw error;
    return data;
  }

  const queue = readLocalQueue();
  const ownReports = queue.reports.filter((report) => report.reporter === user.id);
  if (ownReports.some((report) =>
    report.status === "pending" && report.target_kind === target.kind && report.target_id === target.id,
  )) return "duplicate";
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  if (ownReports.filter(({ created_at }) => Date.parse(created_at) > cutoff).length >= 10) return "limit";

  queue.reports.push({
    id: uid("report"),
    target_kind: target.kind,
    target_id: target.id,
    target_name: target.name,
    reason,
    details: details.trim(),
    reporter: user.id,
    status: "pending",
    created_at: new Date().toISOString(),
  });
  localStorage.setItem(storageKey, JSON.stringify(queue));
  return "saved";
}

export async function listContentReports(shared: boolean): Promise<ContentReport[]> {
  if (!shared) return readLocalQueue().reports.filter((report) => report.status === "pending");

  const client = await reportsClient();
  const { data: allowed, error: accessError } = await client.rpc("is_admin");
  if (accessError) throw accessError;
  if (!allowed) throw new Error("Report moderation access denied");
  const { data, error } = await client.from("content_reports")
    .select("id,target_kind,target_id,target_name,reason,details,created_at")
    .eq("status", "pending")
    .order("created_at")
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function reviewContentReport(id: string, decision: ReportDecision, shared: boolean) {
  if (shared) {
    const client = await reportsClient();
    const { error } = await client.rpc("review_content_report", { p_report: id, p_decision: decision });
    if (error) throw error;
    return;
  }

  const queue = readLocalQueue();
  const report = queue.reports.find((item) => item.id === id);
  if (!report || report.status !== "pending") throw new Error("Report already reviewed");
  report.status = decision;
  if (decision === "resolved") {
    queue.checks[`${report.target_kind}:${report.target_id}`] = new Date().toISOString();
  }
  localStorage.setItem(storageKey, JSON.stringify(queue));
}

export async function getContentCheck(target: ReportTarget, shared: boolean): Promise<string | null> {
  if (!shared) return readLocalQueue().checks[`${target.kind}:${target.id}`] ?? null;

  const client = await reportsClient();
  const { data, error } = await client.from("content_checks")
    .select("verified_at")
    .eq("target_kind", target.kind)
    .eq("target_id", target.id)
    .maybeSingle();
  if (error) throw error;
  return data?.verified_at ?? null;
}
