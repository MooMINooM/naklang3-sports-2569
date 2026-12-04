begin;
do $$
declare imp uuid:='48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; d jsonb; nums jsonb; item jsonb; seq bigint; serial text;
begin
 select document into d from sports_naklang3_enrollment_runtime where import_id=imp for update;
 if d ? 'certificateNumbers' then raise exception 'Certificate numbers already initialized'; end if;
 nums:='{}'::jsonb;
 select coalesce(max((substring(c->>'serial' from '^NK3/2569/([0-9]+)$'))::bigint),0)+1 into seq from jsonb_array_elements(d->'certificates') c;
 for item in select value from jsonb_array_elements(d->'certificates') loop
  if item->>'serial' ~ '^NK3/2569/[0-9]+$' and item->>'registrationId' is not null then nums:=nums||jsonb_build_object(item->>'registrationId',item->>'serial'); end if;
 end loop;
 for item in select value from jsonb_array_elements(d->'registrations') loop
  if not nums ? (item->>'id') then
   serial:='NK3/2569/'||lpad(seq::text,5,'0');
   nums:=nums||jsonb_build_object(item->>'id',serial);seq:=seq+1;
  end if;
 end loop;
 d:=jsonb_set(jsonb_set(d,'{certificateNumbers}',nums),'{nextCertificateNumber}',to_jsonb(seq));
 update sports_naklang3_enrollment_runtime set document=d,version=version+1,updated_at=now() where import_id=imp;
end $$;
commit;
