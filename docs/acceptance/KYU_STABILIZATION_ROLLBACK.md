# Kyu Functional Stabilization Rollback Plan

**Baseline Commit:** `557bcf5e93f84ea84bd2f106f915cecb5d524d4c`  
**Stabilization Branch:** `Kyu-stabilization` (`e381e76` + acceptance documentation)

---

## 1. Non-Destructive Rollback Properties

- All stabilization schema changes are **additive**:
  - `20261128100000_kyu_stabilization_wave1_resources_and_progress.sql` adds nullable/defaulted columns and two new tables (`course_topics`, `course_sync_families`) without deleting historical `personal_task_states` or Lecture Companion data.
  - `20261128110000_kyu_stabilization_wave2_sync_and_entitlement.sql` drops the restrictive `provider_submissions` non-null `submitted_at` constraint and adds lease/scheduler columns and `revoke_google_access` / `course_diagnostics` actions without dropping existing vectors (`1536`d or `2048`d).
  - `coursebridge/supabase/migrations/20261128120000_student_self_registration.sql` scopes all objects inside `coursebridge` and leaves existing users/courses untouched.
- Application code keeps legacy compatibility fallbacks (`academic-snapshot.ts` legacy column select on `42703`/`PGRST204`, `PGRST202` empty `freshness`/`topics`, `kyu_google_sync` legacy `version` fallback when `leaseId` is omitted).

---

## 2. Code / Build Rollback (Git & Runtime Releases)

1. Revert application builds on Azure VM / Cloudflare Pages back to the prior known-good release symlinks (`0FuvzmvpFUvH9AZeQEvo-` / `b6wFmzfjD4y3eu17FuuNU` and Pages deployment `1ba2fac3-2eda-4610-8a0d-cf694a304883`) if a runtime regression occurs after deployment.
2. In Git (only when owner-authorized): create a revert branch/commit back to `557bcf5e93f84ea84bd2f106f915cecb5d524d4c` (never force-reset shared branches).

---

## 3. Azure Systemd Worker Rollback

```bash
# Disable scheduled due-account academic polling without stopping Kyu web or Lecture Companion:
sudo systemctl stop kyu-academic-sync.timer kyu-academic-sync.service
sudo systemctl disable kyu-academic-sync.timer

# If reverting knowledge worker to pre-stabilization script args:
# Restore previous kyu-knowledge-worker.service and run:
sudo systemctl daemon-reload
sudo systemctl restart kyu-knowledge-worker.service
```

---

## 4. n8n & Database Contingency Controls

- **n8n Workflow:** Re-import previous workflow export version `196ae213-cf4c-435b-83a5-2239ecc49bfd` to restore pre-stabilization Gemini routing without touching credentials.
- **CourseBridge Self-Registration Emergency Pause:** Revoke `insert` on `coursebridge.cb_people` from `cb_runtime` (or drop policy `cbp_register_student_runtime`) in an emergency SQL migration without affecting existing logins (`POST /api/auth/login`), OAuth grants, or teacher/student coursework.
- **Provider Checklist Enforcement Fallback:** If UI deployment lags behind `20261128100000`, `academic-snapshot` and `/api/academic-data` continue functioning safely; only interactive checklist writes on provider items fail cleanly with `403 PROVIDER_PROGRESS_READ_ONLY` without mutating or corrupting historical rows.
