# Jae Bloom Supabase backend

This directory contains Edge Function source and migration history recovered from the live Supabase project.

## Edge Functions

- `functions/username-auth/index.ts` — deployed version 7. Gateway JWT verification is disabled because signup and recovery are public actions; protected actions validate user JWTs inside the function.
- `functions/delete-account/index.ts` — deployed version 2. Gateway JWT verification is enabled and the function validates the user token before deletion.

## Database migrations

SQL migration files in `migrations/` are reconstructed from applied migration history in the live project. They reflect statements recorded by the project, not an independently generated schema dump.

## Secrets

Do not create or commit a production `.env` file. Supabase injects `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` into deployed Edge Functions. Local development secrets belong in `supabase/functions/.env`, which is ignored by Git.

## Deploying

Review migrations and test locally before deploying. Link the Supabase CLI to the intended project, then use the documented Supabase CLI workflow. Do not push production migrations or redeploy functions without reviewing the diff and confirming the target project.
