import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// Drives the isolated preview from stage3-local-audio-http's setup (sandbox on 3474, mocked provider app on 3475)
// with Chromium's synthetic microphone, so the real MediaRecorder, level meter and End path run end to end.
const app = "http://127.0.0.1:3475";
const sandbox = "http://127.0.0.1:3474";
const shots = process.env.KYU_SHOTS ?? "shots";
await mkdir(shots, { recursive: true });
const { accounts } = await (await fetch(sandbox + "/_sandbox")).json();
const playwright = await import(process.env.KYU_PLAYWRIGHT_MODULE ? pathToFileURL(process.env.KYU_PLAYWRIGHT_MODULE).href : "playwright");
const browser = await playwright.chromium.launch({
  headless: true,
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});
const contexts = [];
const pages = [];
const log = [];

async function signIn(account, viewport) {
  const context = await browser.newContext({ viewport, permissions: ["microphone"], colorScheme: "light" });
  contexts.push(context);
  const page = await context.newPage();
  page.setDefaultTimeout(45_000);
  page.on("console", message => { if (message.type() === "error") log.push("console: " + message.text().slice(0, 200)); });
  page.on("response", response => { if (response.request().method() === "POST" && response.url().includes("/api/lectures/")) log.push("POST " + new URL(response.url()).pathname.split("/").slice(-1)[0] + " " + response.status()); });
  pages.push(page);
  await page.goto(app + "/sign-in", { waitUntil: "domcontentloaded" });
  const openFolder = page.getByRole('button', { name: 'Open your folder' });
  if (await openFolder.count()) await openFolder.click();
  await page.locator("#email").fill(account.email);
  await page.locator("#password").fill("Stage3SandboxOnly");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(app + "/home");
  return page;
}
const api = (page, account, path, body) => page.request.post(app + "/api/lectures/" + account.course + path, {
  headers: { "X-Kyu-Student": account.id, Origin: app }, data: body,
});

try {
  const [teacherAccount, studentAccount] = accounts;
  const teacher = await signIn(teacherAccount, { width: 1440, height: 1000 });
  const created = await api(teacher, teacherAccount, "", {
    title: "Graph traversal studio", date: "2026-11-24", start: "09:00", end: "10:30", meetUrl: "https://meet.google.com/abc-defg-hij",
  });
  assert.equal(created.status(), 200);
  const lectureId = (await created.json()).data.id;
  const lecturePath = account => app + "/courses/" + account.course + "/lectures/" + lectureId;

  await teacher.goto(lecturePath(teacherAccount));
  await teacher.getByRole("button", { name: "New recording" }).click();
  await teacher.getByRole("checkbox", { name: /required notice/ }).check();
  await teacher.getByRole("button", { name: "Start microphone" }).click();
  await teacher.getByRole("button", { name: "End recording" }).waitFor();
  await teacher.getByRole("tab", { name: "Transcript" }).click();
  await teacher.getByText(/Listening/).first().waitFor();
  const meter = await teacher.locator(".kyu-meter-bar").evaluateAll(bars => bars.map(bar => bar.style.transform));
  await teacher.waitForTimeout(1500);
  const moved = await teacher.locator(".kyu-meter-bar").evaluateAll(bars => bars.map(bar => bar.style.transform));
  assert.notDeepEqual(meter, moved, "meter follows real analyser samples");
  log.push("microphone opened and the meter moved with the synthetic input");
  await teacher.screenshot({ path: shots + "/teacher-listening-1440.png" });

  await teacher.getByText("Just transcribed").waitFor({ timeout: 40_000 });
  await teacher.waitForTimeout(500);
  await teacher.screenshot({ path: shots + "/teacher-passage-reveal-1440.png" });
  log.push("the first 12 s clip arrived and revealed in place");

  // End mid-clip: the final partial clip must still be transcribed and saved.
  await teacher.waitForTimeout(4000);
  await teacher.getByRole("button", { name: "End recording" }).click();
  await teacher.getByRole("button", { name: "New recording" }).waitFor({ timeout: 60_000 });
  const ended = await (await teacher.request.get(app + "/api/lectures/" + teacherAccount.course + "/" + lectureId, {
    headers: { "X-Kyu-Student": teacherAccount.id },
  })).json();
  assert.equal(ended.data.recording.status, "completed", JSON.stringify(ended.data.recording));
  assert.equal(ended.data.segments.length, 2, "the final clip recorded before End was saved");
  log.push("End saved the in-flight final clip and the recording completed");

  // Cancel while the microphone is opening: the attempt the server already created must still end.
  await teacher.getByText("Just transcribed").waitFor({ state: "detached" });
  await teacher.getByRole("button", { name: "New recording" }).click();
  await teacher.getByRole("checkbox", { name: /required notice/ }).check();
  await teacher.getByRole("button", { name: "Start microphone" }).click();
  await teacher.getByRole("button", { name: "End recording" }).click();
  await teacher.getByRole("button", { name: "Resume recording" }).waitFor({ timeout: 30_000 });
  const afterCancel = await (await teacher.request.get(app + "/api/lectures/" + teacherAccount.course + "/" + lectureId, {
    headers: { "X-Kyu-Student": teacherAccount.id },
  })).json();
  assert.equal(afterCancel.data.recordings.filter(row => row.status === "recording" || row.status === "processing").length, 0);
  log.push("End pressed while opening still closed the new attempt");

  await teacher.getByRole("button", { name: "New recording" }).click();
  await teacher.getByRole("checkbox", { name: /required notice/ }).check();
  await teacher.getByRole("button", { name: "Start microphone" }).click();
  await teacher.locator(".kyu-meter-bar").first().waitFor();
  await teacher.getByText("Just transcribed").waitFor({ timeout: 40_000 });
  await teacher.getByRole("button", { name: "End recording" }).click();
  await teacher.getByRole("button", { name: "Resume recording" }).waitFor({ timeout: 60_000 });

  const student = await signIn(studentAccount, { width: 1440, height: 1000 });
  await student.goto(lecturePath(studentAccount));
  await student.getByRole("tab", { name: "Transcript" }).click();
  await student.getByRole("button", { name: /History · 3/ }).click();
  await student.waitForTimeout(400);
  await student.screenshot({ path: shots + "/student-history-1440.png" });
  const rows = student.locator("#lecture-recording-history button");
  assert.equal(await rows.count(), 3);
  await rows.nth(2).click();
  await student.getByText(/2 passages/).first().waitFor();
  await student.reload();
  await student.getByRole("tab", { name: "Transcript" }).click();
  log.push("student switched recordings from history");
  assert.equal(await student.getByRole("button", { name: "New recording" }).count(), 0, "students have no capture controls");

  for (const [width, height] of [[390, 844], [360, 800]]) {
    const phone = await signIn(studentAccount, { width, height });
    await phone.goto(lecturePath(studentAccount));
    await phone.getByRole("tab", { name: "Transcript" }).click();
    await phone.getByText(/passage/).first().waitFor();
    await phone.waitForFunction(size => document.documentElement.scrollWidth === size, width);
    await phone.screenshot({ path: shots + "/student-transcript-" + width + ".png", fullPage: true });
  }
  const teacherPhone = await signIn(teacherAccount, { width: 390, height: 844 });
  await teacherPhone.goto(lecturePath(teacherAccount));
  await teacherPhone.getByRole("button", { name: "Resume recording" }).waitFor();
  await teacherPhone.waitForFunction(() => document.documentElement.scrollWidth === 390);
  await teacherPhone.screenshot({ path: shots + "/teacher-controls-390.png", fullPage: true });
  log.push("no horizontal overflow at 390 and 360 px");
  console.log("Recordings browser passed: " + log.join("; ") + ".");
} catch (failure) {
  for (const [index, page] of pages.entries()) await page.screenshot({ path: shots + "/failure-" + index + ".png" }).catch(() => {});
  console.log("Diagnostics: " + log.join(" | "));
  throw failure;
} finally {
  for (const context of contexts.reverse()) await context.close();
  await browser.close();
}
