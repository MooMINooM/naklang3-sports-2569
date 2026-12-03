-- Keep the complete bracket before dates and times are assigned.
ALTER TABLE public.sports_naklang3_matches
 ALTER COLUMN day DROP NOT NULL,
 ALTER COLUMN start_time DROP NOT NULL,
 ALTER COLUMN end_time DROP NOT NULL;
ALTER TABLE public.sports_naklang3_matches ADD CONSTRAINT sports_naklang3_complete_schedule CHECK (
 (day IS NULL AND start_time IS NULL AND end_time IS NULL) OR
 (day IS NOT NULL AND start_time IS NOT NULL AND end_time IS NOT NULL)
);
DO $$
DECLARE def text;
BEGIN
 SELECT pg_get_functiondef('public.sports_naklang3_commit(uuid,bigint,jsonb,jsonb,jsonb)'::regprocedure) INTO def;
 def := replace(def,'x.start::time','nullif(x.start,'''')::time');
 EXECUTE def;
 SELECT pg_get_functiondef('public.sports_naklang3_snapshot(uuid)'::regprocedure) INTO def;
 def := replace(def,'to_char(m.start_time,''HH24:MI'')','coalesce(to_char(m.start_time,''HH24:MI''),'''')');
 EXECUTE def;
END $$;
