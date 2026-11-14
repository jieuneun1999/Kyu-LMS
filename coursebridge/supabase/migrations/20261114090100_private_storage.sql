insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('coursebridge-materials', 'coursebridge-materials', false, 10485760, array['application/octet-stream']),
  ('coursebridge-submissions', 'coursebridge-submissions', false, 10485760, array['application/octet-stream']);
