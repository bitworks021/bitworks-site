import "server-only";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Service-role client for admin pages. Checks the admin role FIRST, in the page
 * itself (layouts and pages render in parallel, so a layout check alone is not enough).
 */
export async function adminDb() {
  await requireRole(["admin"], "/admin");
  return createAdminClient();
}
