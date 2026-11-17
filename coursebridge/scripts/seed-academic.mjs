import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { subjects, defaultEnrollment } from './academic-catalogue.mjs';
import { pdf } from './fixtures.mjs';
import { hashPassword, sha256 } from '../src/server/crypto.ts';
import { putPrivate, removePrivate } from '../src/server/files.ts';

const target = new URL(process.env.COURSEBRIDGE_FIXTURE_DATABASE_URL ?? 'postgresql://postgres@127.0.0.1:55441/coursebridge_fixture');
if (process.env.NODE_ENV === 'production' || !['postgresql:', 'postgres:'].includes(target.protocol) ||
    target.hostname !== '127.0.0.1' || !target.port || target.search || !/^\/coursebridge_fixture(?:_[a-z0-9_]+)?$/.test(target.pathname)) {
  throw new Error('The fixture command accepts only a disposable local PostgreSQL target.');
}
const storage = new URL(process.env.COURSEBRIDGE_SUPABASE_URL ?? 'http://127.0.0.1:54321');
if (storage.hostname !== '127.0.0.1' || storage.origin !== storage.href.slice(0, -1)) throw new Error('Use a bare local Storage origin.');
console.log(JSON.stringify({ target: target.host + target.pathname, storage: storage.origin, catalogue: defaultEnrollment, reset: false }, null, 2));
if (!process.argv.includes('--apply')) process.exit(0);
if (!process.env.COURSEBRIDGE_FIXTURE_DATABASE_URL || !process.env.COURSEBRIDGE_SUPABASE_URL ||
    process.env.COURSEBRIDGE_BACKEND !== 'supabase' || !process.env.COURSEBRIDGE_SUPABASE_PUBLISHABLE_KEY ||
    !process.env.COURSEBRIDGE_STORAGE_USER_ID || !process.env.COURSEBRIDGE_STORAGE_EMAIL || !process.env.COURSEBRIDGE_STORAGE_PASSWORD) {
  throw new Error('Configure disposable Supabase storage before applying fixtures.');
}

const connection = new pg.Client({ connectionString: target.href });
const mime = 'application/pdf';
const corpusRoot = new URL('../../tests/fixtures/mai-lessons/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('rag_evaluation_manifest.json', corpusRoot), 'utf8'));
const lessons = new Map();
for (const entry of manifest.courses) {
  if (!/^[A-Za-z0-9_]+\.pdf$/.test(entry.pdf)) throw new Error('Unexpected lesson filename.');
  const bytes = await readFile(new URL(entry.pdf, corpusRoot));
  if (sha256(bytes) !== entry.sha256 || entry.synthetic !== true) throw new Error('Lesson fixture does not match the manifest.');
  lessons.set(entry.code, { fileName: entry.pdf, bytes });
}
if (lessons.size !== subjects.length || subjects.some(subject => !lessons.has(subject.code))) throw new Error('The lesson catalogue is incomplete.');
const privateFiles = [];
const password = process.env.COURSEBRIDGE_SEED_PASSWORD;
if (!password) throw new Error('Supply the synthetic account password in the environment.');
await connection.connect();
let committing = false;
try {
  await connection.query('begin');
  await connection.query('set local search_path = coursebridge, pg_catalog, pg_temp');
  await connection.query("select pg_advisory_xact_lock(hashtextextended('coursebridge-academic-seed', 0))");
  const result = await connection.query("select count(*)::int as count from cb_classes where slug is null or slug not like 'mai-%'");
  if (result.rows[0].count) throw new Error('Refusing to apply fixtures to an existing legacy catalogue.');

  async function person(email, role, name) {
    const inserted = await connection.query(`insert into cb_people (email, password_hash, role, display_name)
      values ($1,$2,$3,$4) on conflict (email) do nothing returning id`, [email, await hashPassword(password), role, name]);
    return inserted.rows[0]?.id ?? (await connection.query('select id from cb_people where email=$1 and role=$2', [email, role])).rows[0]?.id;
  }
  const teacher = await person('mai.teacher@coursebridge.test', 'teacher', 'Prof. Rivera');
  const student = await person('mai.student@coursebridge.test', 'student', 'Sam Rivera');
  const restricted = await person('mai.restricted@coursebridge.test', 'student', 'Jo Santos');
  if (!teacher || !student || !restricted) throw new Error('A fixture identity has an unexpected role.');

  for (const subject of subjects) {
    const slug = `mai-${subject.code.toLowerCase()}`;
    const { rows: [course] } = await connection.query(`insert into cb_classes (slug,title,code,section,description,join_code,owner_id)
      values ($1,$2,$3,'BSIT Demo A',$4,$5,$6) on conflict (slug) do update set slug=excluded.slug returning id, owner_id`,
    [slug, subject.title, subject.code, `Synthetic teaching materials for ${subject.title}.`, randomBytes(6).toString('hex').toUpperCase().replaceAll(/[01]/g, 'Z').slice(0, 6), teacher]);
    if (course.owner_id !== teacher) throw new Error('Fixture class has an unexpected owner.');
    for (const id of subject.code === 'TECH' ? [student] : [student, restricted]) {
      await connection.query('insert into cb_enrollments (class_id,student_id) values ($1,$2) on conflict do nothing', [course.id, id]);
    }
    const { fileName, bytes: lesson } = lessons.get(subject.code);
    if (!(await connection.query('select id from cb_materials where slug=$1', [slug])).rowCount) {
      const currentVersion = subject.revision ? 2 : 1;
      const { rows: [document] } = await connection.query(`insert into cb_materials (slug,class_id,title,category,current_version)
        values ($1,$2,$3,'pdf',$4) returning id`, [slug, course.id, fileName, currentVersion]);
      for (let version = 1; version <= currentVersion; version++) {
        const previous = currentVersion > 1 && version === 1;
        const bytes = previous ? pdf(subject.reference, subject.text) : lesson;
        const path = await putPrivate('materials', bytes);
        privateFiles.push(path);
        await connection.query(`insert into cb_material_versions (material_id,version,mime_type,file_name,size_bytes,sha256,storage_path,source_reference)
          values ($1,$2,$3,$4,$5,$6,$7,$8)`, [document.id, version, mime, previous ? 'Routing fundamentals.pdf' : fileName, bytes.length, sha256(bytes), path, `cb://materials/${document.id}/v${version}`]);
      }
    }
    if (subject.code === 'NET' || subject.code === 'PM') {
      await connection.query(`insert into cb_assignments (slug,class_id,title,description,due_at,state,max_points,updated_by)
        values ($1,$2,$3,$4,now()+interval '7 days','published',50,$5) on conflict (slug) do nothing`,
      [`${slug}-review`, course.id, `${subject.code} reading review`, 'Summarize one principle from the material using an original example.', teacher]);
      if (subject.code === 'NET') {
        const { rows: [submission] } = await connection.query(`insert into cb_submissions (assignment_id,student_id,status,submitted_at)
          select id,$2,'turned_in',now() from cb_assignments where slug=$1
          on conflict (assignment_id,student_id) do nothing returning id`, [`${slug}-review`, student]);
        if (submission) {
          const bytes = pdf('Networking review', ['Both 10.40.2.0/24 and 10.40.0.0/16 match 10.40.2.19. The /24 wins because it is more specific.']);
          const path = await putPrivate('submissions', bytes);
          privateFiles.push(path);
          await connection.query(`insert into cb_submission_files (submission_id,file_name,mime_type,size_bytes,sha256,storage_path)
            values ($1,'Networking review.pdf',$2,$3,$4,$5)`, [submission.id, mime, bytes.length, sha256(bytes), path]);
        }
      }
    }
  }
  const clientId = process.env.COURSEBRIDGE_KYU_CLIENT_ID ?? 'kyu-local';
  await connection.query(`insert into cb_api_clients (client_id,name,redirect_uris) values ($1,'Kyu local', $2)
    on conflict (client_id) do nothing`, [clientId, ['http://127.0.0.1:3444/api/connections/simulated-lms/callback']]);
  committing = true;
  await connection.query('commit');
} catch (error) {
  if (!committing) {
    await connection.query('rollback').catch(() => null);
    await Promise.allSettled(privateFiles.map(removePrivate));
  }
  throw error;
} finally {
  await connection.end();
}
console.log('Applied seven synthetic subject definitions.');
