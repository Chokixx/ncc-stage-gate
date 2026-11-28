ALTER TABLE public.stage_content DROP CONSTRAINT stage_content_stage_check;
ALTER TABLE public.stage_content ADD CONSTRAINT stage_content_stage_check CHECK (stage = ANY (ARRAY['alpha'::text, 'beta'::text, 'delta'::text, 'omega'::text]));
INSERT INTO public.stage_content (stage, intro, sponsor_enabled, sponsor_name, case_data_enabled, nda_enabled)
VALUES ('omega', 'Bienvenidos a Omega, la Gran Final del National Case Competition 2026. Sube aquí la presentación final de tu equipo en PDF o PowerPoint.', false, '', false, false)
ON CONFLICT (stage) DO NOTHING;