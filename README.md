# Jae Bloom

Jae Bloom is a menstrual health and period-tracking website that helps users track their cycles, monitor symptoms, estimate upcoming periods, and learn about reproductive health in a simple, supportive, and private space.

## Website

The static front end is in the repository root:
- `index.html`
- `styles.css`
- `script.js`
- `config.js`
- `assets/icon.svg`

## Supabase backend

The `supabase/` directory contains the Edge Function source recovered from the deployed Jae Bloom Supabase project and the database migration history:
- `supabase/functions/username-auth/`
- `supabase/functions/delete-account/`
- `supabase/migrations/`
- `supabase/config.toml`

The migrations are historical records reconstructed from the live project's applied migration history. Review them before using them to initialize another database.

## Local development

1. Install Node.js and the Supabase CLI.
2. Serve the front end with `node server.cjs`.
3. For backend work, link the Supabase CLI to the intended project and use the Supabase local development workflow.
4. Keep local credentials in `supabase/functions/.env` or another ignored environment file. Never commit service-role or secret keys.

The deployed Edge Functions receive `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from Supabase's managed environment. The browser configuration uses a publishable key; database access is protected by row-level security.

## Important

- Do not run production migrations or redeploy Edge Functions without reviewing changes and confirming the target project.
- The cycle predictions are estimates, not contraception or medical advice.
- The repository does not contain production secrets, live user records, or a full database backup.
