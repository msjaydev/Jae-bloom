-- Hardens the SECURITY DEFINER rate-limit helper against search_path injection.
-- All application objects referenced by this function are schema-qualified.

alter function public.consume_public_auth_rate_limit(text, text, integer, integer) set search_path = '';
