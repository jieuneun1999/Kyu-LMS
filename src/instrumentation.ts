export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { lectureSttConfig } = await import("@/server/lectures/stt-config");
    lectureSttConfig();
  }
}
