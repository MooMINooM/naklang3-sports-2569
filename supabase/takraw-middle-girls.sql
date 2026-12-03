-- Fixed four-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=70 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='TMG' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing takraw middle girls results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'TMG';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('TMG',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='TMG'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='TMG'),'assignment',c#>'{groupDraw,assignments,takraw:middle:girls}','scheduleTeams',c#>'{scheduleTeams,takraw:middle:girls}')));
 c := jsonb_set(c,'{groupDraw,assignments,takraw:middle:girls}','{"1":"7","2":"10","3":"8","4":"2"}');
 c := jsonb_set(c,'{scheduleTeams,takraw:middle:girls}','["7","10","8","2"]');
 c := jsonb_set(c,'{roster,takraw:middle:girls}','""');
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='TMG';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='TMG';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'TMG-'||slot,'TMG',null,slot::integer,'ทีม '||slot,c->'teamNumbers'->>number,c->'schoolLogos'->>(c->'teamNumbers'->>number),'approved_takraw_middle_girls',slot::integer
 FROM (VALUES('1','7'),('2','10'),('3','8'),('4','2')) x(slot,number);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'TMG-'||lpad(n::text,2,'0'),'TMG',NULL::integer,NULL::time,NULL::time,duration,stage,CASE stage WHEN 'round_robin' THEN 'พบกันหมด' WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),f,ht.id,at.id,h,a,true,'approved_takraw_middle_girls',n
 FROM (VALUES
 (1,NULL,NULL,45,'round_robin','','ทีม 1','ทีม 2','T2'),
 (2,NULL,NULL,45,'round_robin','','ทีม 1','ทีม 3','T2'),
 (3,NULL,NULL,45,'round_robin','','ทีม 1','ทีม 4','T2'),
 (4,NULL,NULL,45,'round_robin','','ทีม 2','ทีม 3','T2'),
 (5,NULL,NULL,45,'round_robin','','ทีม 2','ทีม 4','T2'),
 (6,NULL,NULL,45,'round_robin','','ทีม 3','ทีม 4','T2'),
 (7,NULL,NULL,45,'third','','อันดับ 3 พบกันหมด','อันดับ 4 พบกันหมด','T2'),
 (8,NULL,NULL,45,'final','','อันดับ 1 พบกันหมด','อันดับ 2 พบกันหมด','T2')) x(n,d,t,duration,stage,g,h,a,f)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='TMG' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='TMG' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'TMG';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
