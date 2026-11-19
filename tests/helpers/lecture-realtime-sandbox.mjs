export async function setupLectureRealtime(db) {
  await db.exec(`
    create schema realtime;
    grant usage on schema realtime to anon, authenticated, service_role;
    create function realtime.topic() returns text language sql stable as $$
      select current_setting('realtime.topic',true)
    $$;
    create table realtime.messages(extension text, topic text, private boolean, payload jsonb);
    alter table realtime.messages enable row level security;
    grant select, insert on realtime.messages to authenticated;
    create function realtime.send(payload jsonb, event text, topic text, private boolean) returns void
    language sql as $$insert into realtime.messages values ('broadcast',topic,private,payload)$$;
  `);
}
