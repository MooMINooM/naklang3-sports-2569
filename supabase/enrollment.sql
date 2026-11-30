-- Isolated registration and certificate state; existing competition tables are read only.
CREATE TABLE public.sports_naklang3_enrollment_runtime (
 import_id uuid PRIMARY KEY REFERENCES public.sports_naklang3_imports(id),
 version bigint NOT NULL DEFAULT 1,
 document jsonb NOT NULL DEFAULT '{}'::jsonb,
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sports_naklang3_enrollment_runtime ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sports_naklang3_enrollment_runtime FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.sports_naklang3_enrollment_runtime TO service_role;
CREATE POLICY sports_naklang3_enrollment_service ON public.sports_naklang3_enrollment_runtime FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE FUNCTION public.sports_naklang3_entries_read(p_import_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('version',version,'document',document) FROM public.sports_naklang3_enrollment_runtime WHERE import_id=p_import_id;
$$;
CREATE FUNCTION public.sports_naklang3_entries_commit(p_import_id uuid,p_version bigint,p_document jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE changed integer;
BEGIN
 UPDATE public.sports_naklang3_enrollment_runtime SET document=p_document,version=version+1,updated_at=now() WHERE import_id=p_import_id AND version=p_version;
 GET DIAGNOSTICS changed=ROW_COUNT;
 RETURN changed=1;
END;
$$;
REVOKE ALL ON FUNCTION public.sports_naklang3_entries_read(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.sports_naklang3_entries_commit(uuid,bigint,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sports_naklang3_entries_read(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.sports_naklang3_entries_commit(uuid,bigint,jsonb) TO service_role;
INSERT INTO public.sports_naklang3_enrollment_runtime(import_id) SELECT id FROM public.sports_naklang3_imports WHERE id='48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9' ON CONFLICT DO NOTHING;
