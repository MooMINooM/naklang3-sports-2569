-- Fixed four-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=62 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FMB' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing football middle boys results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FMB';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('FMB',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='FMB'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='FMB'),'assignment',c#>'{groupDraw,assignments,football:middle:boys}','scheduleTeams',c#>'{scheduleTeams,football:middle:boys}')));
 c := jsonb_set(c,'{groupDraw,assignments,football:middle:boys}','{"1":"7","2":"8","3":"2","4":"10"}');
 c := jsonb_set(c,'{scheduleTeams,football:middle:boys}','["7","8","2","10"]');
 c := jsonb_set(c,'{roster,football:middle:boys}','""');
 c := jsonb_set(c,'{settings,eventDayWindows}',coalesce(c#>'{settings,eventDayWindows}','{}') || jsonb_build_object('football:middle:boys','{"1":{"start":"11:00","end":"17:30"},"2":{"start":"08:30","end":"17:30"},"3":{"start":"08:30","end":"15:00"},"4":{"start":"08:30","end":"17:30"}}'::jsonb));
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FMB';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='FMB';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'FMB-'||slot,'FMB',null,slot::integer,'ทีม '||slot,c->'teamNumbers'->>number,c->'schoolLogos'->>(c->'teamNumbers'->>number),'approved_middle_boys',slot::integer
 FROM (VALUES('1','7'),('2','8'),('3','2'),('4','10')) x(slot,number);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'FMB-'||lpad(n::text,2,'0'),'FMB',d,t::time,(t::time+make_interval(mins=>duration))::time,duration,stage,CASE stage WHEN 'round_robin' THEN 'พบกันหมด' WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),f,ht.id,at.id,h,a,true,'approved_middle_boys',n
 FROM (VALUES
 (1,1,'14:15',30,'round_robin','','ทีม 1','ทีม 2','F4'),
 (2,1,'15:15',30,'round_robin','','ทีม 1','ทีม 3','F4'),
 (3,1,'13:45',30,'round_robin','','ทีม 1','ทีม 4','F4'),
 (4,2,'10:20',30,'round_robin','','ทีม 2','ทีม 3','F4'),
 (5,2,'08:35',30,'round_robin','','ทีม 2','ทีม 4','F4'),
 (6,2,'11:45',30,'round_robin','','ทีม 3','ทีม 4','F4'),
 (7,3,'11:30',40,'third','','อันดับ 3 พบกันหมด','อันดับ 4 พบกันหมด','F4'),
 (8,4,'09:30',40,'final','','อันดับ 1 พบกันหมด','อันดับ 2 พบกันหมด','F3')) x(n,d,t,duration,stage,g,h,a,f)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='FMB' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='FMB' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FMB';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
