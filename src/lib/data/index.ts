import { hasSupabase } from "../supabaseClient";
import type { DataApi } from "./api";
import { demoApi } from "./demoApi";
import { supabaseApi } from "./supabaseApi";

/** Real Supabase backend when keys are configured, otherwise the local demo store. */
export const api: DataApi = hasSupabase ? supabaseApi : demoApi;
export const isDemo = api.mode === "demo";
export type { DataApi };
