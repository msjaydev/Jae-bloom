const base = 'https://khyrlcficyqfljkbfywc.supabase.co';
const key = 'sb_publishable_o7fK4_OJjvOqL_TawMf50A_uekesQmS';
async function check(name, url, options = {}, expected) {
  const response = await fetch(url, options);
  const ok = Array.isArray(expected) ? expected.includes(response.status) : response.status === expected;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + ': HTTP ' + response.status);
  if (!ok) process.exitCode = 1;
}
(async () => {
  await check('Auth service reachable', base + '/auth/v1/health', { headers: { apikey: key } }, 200);
  await check('Anonymous cycle-log read blocked', base + '/rest/v1/cycle_logs?select=id', { headers: { apikey: key, Accept: 'application/json' } }, [401, 403]);
  await check('Account deletion rejects missing JWT', base + '/functions/v1/delete-account', { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: '{}' }, 401);
})().catch(error => { console.error(error.message); process.exitCode = 1; });
