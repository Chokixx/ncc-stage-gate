DROP POLICY IF EXISTS "gmat_teams public read names" ON public.gmat_teams;
DROP POLICY IF EXISTS "ncc_registered_teams public read" ON public.ncc_registered_teams;
REVOKE ALL ON public.gmat_teams FROM anon, authenticated;
REVOKE ALL ON public.ncc_registered_teams FROM anon, authenticated;
GRANT ALL ON public.gmat_teams TO service_role;
GRANT ALL ON public.ncc_registered_teams TO service_role;