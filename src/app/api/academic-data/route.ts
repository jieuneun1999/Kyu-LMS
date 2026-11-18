import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { isObject } from "@/features/personal-tasks/contract";
import { visibleCatalogue } from "@/server/workspace-catalogue";

export async function GET(request: Request) {
  return academicRequest(request, false, async (ownerId, client) => {
    const snapshot = await client.rpc("m3a_academic_snapshot");
    if (!snapshot.error) {
      const data = visibleCatalogue(snapshot.data, ownerId);
      if (!isObject(data) || !Array.isArray(data.providerItems) || !data.providerItems.length) return data;
      const visibleItems = new Set(data.providerItems.filter(isObject).map(item => item.id));
      const submissionReceipts = [];
      const pageSize = 500;
      for (let offset = 0; ; offset += pageSize) {
        const page = await client.from("provider_submissions").select("item_id,google_state,last_verified_at")
          .eq("user_id", ownerId).eq("provider", "google_classroom").not("google_state", "is", null)
          .order("item_id").range(offset, offset + pageSize - 1);
        if (page.error) {
          if (page.error.code === "42703" || page.error.code === "PGRST204") return data;
          return { ...data, submissionReceipts: null };
        }
        submissionReceipts.push(...page.data.filter(receipt => visibleItems.has(receipt.item_id)));
        if (page.data.length < pageSize) break;
      }
      return { ...data, submissionReceipts };
    }
    if (snapshot.error.code !== "PGRST202") throw new AcademicError("UNAVAILABLE", "Your workspace could not be loaded. Saved data has been retained.");
    const [tasks, courses] = await Promise.all([client.rpc("m2_list_personal_tasks"), client.from("courses").select("id,name,code,provider").eq("user_id", ownerId)]);
    if (tasks.error || courses.error) throw new AcademicError("UNAVAILABLE", "Your saved tasks could not be loaded.");
    return visibleCatalogue({ tasks: tasks.data, courses: courses.data, providerItems: [], providerReady: false }, ownerId);
  });
}
