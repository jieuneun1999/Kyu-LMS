import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";

export async function GET(request: Request) {
  return academicRequest(request, false, async (ownerId, client) => {
    const snapshot = await client.rpc("m3a_academic_snapshot");
    if (!snapshot.error) return snapshot.data;
    if (snapshot.error.code !== "PGRST202") throw new AcademicError("UNAVAILABLE", "Your workspace could not be loaded. Saved data has been retained.");
    const [tasks, courses] = await Promise.all([client.rpc("m2_list_personal_tasks"), client.from("courses").select("id,name,code,provider").eq("user_id", ownerId)]);
    if (tasks.error || courses.error) throw new AcademicError("UNAVAILABLE", "Your saved tasks could not be loaded.");
    return { tasks: tasks.data, courses: courses.data, providerItems: [], providerReady: false };
  });
}
