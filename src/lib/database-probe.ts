import { isCloudModeConfigured } from "./env";
import { getSupabaseAdmin } from "./supabase/server";

export type DatabaseProbeStatus =
  | "ok"
  | "not_configured"
  | "unreachable"
  | "invalid_key"
  | "schema_missing"
  | "error";

export async function probeDatabase(): Promise<{
  status: DatabaseProbeStatus;
  hint?: string;
}> {
  if (!isCloudModeConfigured()) {
    return { status: "not_configured" };
  }

  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("dashboard_data")
      .select("id")
      .eq("id", "main")
      .maybeSingle();

    if (!error) {
      return { status: "ok" };
    }

    const message = [error.message, error.details, error.hint, error.code]
      .filter(Boolean)
      .join(" ");

    if (/relation.*dashboard_data.*does not exist/i.test(message)) {
      return {
        status: "schema_missing",
        hint: "Esegui supabase/schema.sql nel SQL Editor di Supabase.",
      };
    }

    if (/invalid api key|jwt|unauthorized|permission denied/i.test(message)) {
      return {
        status: "invalid_key",
        hint: "Controlla SUPABASE_SERVICE_ROLE_KEY e NEXT_PUBLIC_SUPABASE_URL su Vercel.",
      };
    }

    if (/fetch failed|ENOTFOUND|ECONNREFUSED|network/i.test(message)) {
      return {
        status: "unreachable",
        hint: "Il progetto Supabase è in pausa, eliminato, o l'URL non è raggiungibile. Riattiva su supabase.com.",
      };
    }

    return { status: "error", hint: message.slice(0, 200) };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Errore sconosciuto.";

    if (/fetch failed|ENOTFOUND|ECONNREFUSED|network/i.test(message)) {
      return {
        status: "unreachable",
        hint: "Il progetto Supabase è in pausa, eliminato, o l'URL non è raggiungibile. Riattiva su supabase.com.",
      };
    }

    return { status: "error", hint: message.slice(0, 200) };
  }
}