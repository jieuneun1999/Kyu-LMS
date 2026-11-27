import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const app = 'http://127.0.0.1:3473';
const sandbox = 'http://127.0.0.1:3474';
const widths = [[1920, 1080], [1440, 900], [1280, 800], [768, 1024], [390, 844], [360, 800]];
const timeout = 60_000;
const fixtureResponse = await fetch(`${sandbox}/_sandbox`, { signal: AbortSignal.timeout(5000) });
assert.equal(fixtureResponse.status, 200, 'Start the Stage 3 sandbox first');
const { accounts } = await fixtureResponse.json();
assert.deepEqual(accounts.map(account => account.role), ['instructor', 'student-a', 'student-b', 'outsider']);
assert.ok(accounts.every(account => account.email === `${account.role}@kyu.example.invalid`));
const playwright = await import(process.env.KYU_PLAYWRIGHT_MODULE ? pathToFileURL(process.env.KYU_PLAYWRIGHT_MODULE).href : 'playwright');
const browser = await playwright.chromium.launch({ channel: 'msedge', headless: true, timeout });
const contexts = [];

async function signIn(account) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  contexts.push(context);
  const page = await context.newPage();
  page.setDefaultTimeout(timeout);
  await page.goto(`${app}/sign-in`, { waitUntil: 'domcontentloaded' });
  const openFolder = page.getByRole('button', { name: 'Open your folder' });
  if (await openFolder.count()) await openFolder.click();
  await page.locator('#email').fill(account.email);
  await page.locator('#password').fill('Stage3SandboxOnly');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(`${app}/home`);
  return { page, course: `${app}/courses/${account.course}?tab=lectures`, account };
}

async function command(actor, lectureId, body) {
  const response = await actor.page.request.post(`${app}/api/lectures/${actor.account.course}/${lectureId}`, {
    headers: { 'X-Kyu-Student': actor.account.id, Origin: app }, data: body,
  });
  assert.equal(response.status(), 200);
}

let teacher, lectureId;
try {
  teacher = await signIn(accounts[0]);
  await teacher.page.goto(teacher.course);
  await teacher.page.getByRole('button', { name: 'Add Lecture', exact: true }).click();
  const title = 'Routing workshop browser check';
  await teacher.page.locator('input[name="title"]').fill(title);
  await teacher.page.locator('input[name="date"]').fill('2099-01-14');
  await teacher.page.locator('input[name="start"]').fill('10:00');
  await teacher.page.locator('input[name="end"]').fill('11:00');
  await teacher.page.locator('input[name="meetUrl"]').fill('https://meet.google.com/abc-defg-hij');
  const published = teacher.page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname === `/api/lectures/${teacher.account.course}`);
  await teacher.page.getByRole('button', { name: 'Publish', exact: true }).click();
  const response = await published;
  assert.equal(response.status(), 200);
  lectureId = (await response.json()).data.id;
  assert.match(lectureId, /^[0-9a-f-]{36}$/);

  const studentA = await signIn(accounts[1]);
  const studentB = await signIn(accounts[2]);
  const outsider = await signIn(accounts[3]);
  for (const actor of [studentA, studentB, outsider]) {
    await actor.page.goto(actor.course);
    await actor.page.getByText(actor === outsider ? 'Lectures appear here when your instructor publishes them.' : title, { exact: true }).waitFor();
    assert.equal(await actor.page.getByRole('button', { name: 'Add Lecture', exact: true }).count(), 0);
  }
  const path = actor => `${app}/courses/${actor.account.course}/lectures/${lectureId}`;
  for (const actor of [studentA, studentB]) {
    await actor.page.goto(path(actor));
    const join = actor.page.getByRole('link', { name: 'Join Google Meet' });
    await join.waitFor();
    assert.equal(await join.getAttribute('target'), '_blank');
    assert.equal(await join.getAttribute('href'), 'https://meet.google.com/abc-defg-hij');
  }
  const note = 'Review the routing example before the lab.';
  const editor = '#lecture-notes-editor';
  const noteSave = studentA.page.waitForResponse(response => response.request().method() === 'POST' &&
    new URL(response.url()).pathname === `/api/lectures/${studentA.account.course}/${lectureId}`);
  await studentA.page.locator(editor).fill(note);
  assert.equal((await noteSave).status(), 200);
  await studentA.page.reload();
  assert.equal(await studentA.page.locator(editor).inputValue(), note);
  await studentB.page.reload();
  assert.equal(await studentB.page.locator(editor).inputValue(), '');

  for (const colorScheme of ['light', 'dark']) {
    await studentA.page.emulateMedia({ colorScheme });
    for (const [width, height] of widths) {
      await studentA.page.setViewportSize({ width, height });
      await studentA.page.waitForFunction(size => document.documentElement.scrollWidth === size, width);
    }
  }
  console.log('Sandbox browser passed instructor publishing, separate student sessions, outsider denial, notes isolation, Meet link attributes, and responsive widths.');
} finally {
  try {
    if (teacher && lectureId) await command(teacher, lectureId, { action: 'cancel' });
  } finally {
    for (const context of contexts.reverse()) await context.close();
    await browser.close();
  }
}
