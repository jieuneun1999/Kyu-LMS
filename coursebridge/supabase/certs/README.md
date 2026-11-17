# Supabase database CA

`prod-ca-2021.crt` is a public trust certificate, not a credential. Downloaded November 17, 2026 over verified HTTPS from:

https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt

The URL is the production expansion of `ssl:certificate_url` in Supabase's [official Dashboard source](https://github.com/supabase/supabase/blob/801e4ad28530b50e0d7a0fd5c137be1ac1237dfe/apps/studio/hooks/custom-content/custom-content.json), used by its [SSL Configuration download button](https://github.com/supabase/supabase/blob/801e4ad28530b50e0d7a0fd5c137be1ac1237dfe/apps/studio/components/interfaces/Settings/Database/SSLConfiguration.tsx). The guessed `supabase.com/prod-ca-2021.crt` and `/downloads/` URLs returned 404; they were not trusted or retained.

File SHA-256: `700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7`.

CourseBridge configures this CA only on its own PostgreSQL connection. Certificate-chain and hostname verification stay enabled. No system trust-store or hosted SSL-enforcement setting is changed. Deployments must include this public file or provide the reviewed replacement through `COURSEBRIDGE_DATABASE_CA_FILE` when Supabase rotates its CA.
