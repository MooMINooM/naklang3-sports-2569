-- Rename the existing joint school without changing membership, draws or results.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; j record;
 new_name text := 'โรงเรียนซำขอนแก่นวิทย์และโรงเรียนบ้านหนองด้วงวังประทุม';
 before_matches text; after_matches text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=61 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Version changed; review before renaming'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m)-'home_label'-'away_label' ORDER BY id)::text) INTO before_matches FROM public.sports_naklang3_matches m WHERE import_id=k;
 c := jsonb_set(c,'{jointNameBackup20261203}',c->'jointTeams');
 FOR j IN SELECT key,value FROM jsonb_each(c->'jointTeams') WHERE value->'members' @> '["3","9"]'::jsonb AND jsonb_array_length(value->'members')=2 LOOP
  c := jsonb_set(c,ARRAY['jointTeams',j.key,'name'],to_jsonb(new_name));
 END LOOP;
 UPDATE public.sports_naklang3_teams SET school_name=new_name WHERE import_id=k AND school_name LIKE '%ซำขอนแก่น%' AND school_name LIKE '%หนองด้วง%';
 UPDATE public.sports_naklang3_matches SET
 home_label=CASE WHEN home_label LIKE '%ซำขอนแก่น%' AND home_label LIKE '%หนองด้วง%' THEN new_name ELSE home_label END,
 away_label=CASE WHEN away_label LIKE '%ซำขอนแก่น%' AND away_label LIKE '%หนองด้วง%' THEN new_name ELSE away_label END
 WHERE import_id=k AND ((home_label LIKE '%ซำขอนแก่น%' AND home_label LIKE '%หนองด้วง%') OR (away_label LIKE '%ซำขอนแก่น%' AND away_label LIKE '%หนองด้วง%'));
 SELECT md5(jsonb_agg(to_jsonb(m)-'home_label'-'away_label' ORDER BY id)::text) INTO after_matches FROM public.sports_naklang3_matches m WHERE import_id=k;
 IF before_matches IS DISTINCT FROM after_matches THEN RAISE EXCEPTION 'Match data changed beyond display labels'; END IF;
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
