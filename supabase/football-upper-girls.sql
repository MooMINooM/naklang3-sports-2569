-- Fixed nine-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=60 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FUG' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing football upper girls results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FUG';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('FUG',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='FUG'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='FUG'),'assignment',c#>'{groupDraw,assignments,football:upper:girls}','scheduleTeams',c#>'{scheduleTeams,football:upper:girls}')));
 c := jsonb_set(c,'{groupDraw,assignments,football:upper:girls}','{"A1":"9","A2":"2","A3":"5","B1":"8","B2":"7","C1":"3","C2":"4","D1":"6","D2":"1"}');
 c := jsonb_set(c,'{scheduleTeams,football:upper:girls}','["9","2","5","8","7","3","4","6","1"]');
 c := jsonb_set(c,'{roster,football:upper:girls}','""');
 c := jsonb_set(c,'{settings,eventDayWindows}',coalesce(c#>'{settings,eventDayWindows}','{}') || jsonb_build_object('football:upper:girls','{"1":{"start":"11:00","end":"17:30"},"2":{"start":"08:30","end":"17:30"},"3":{"start":"08:30","end":"15:00"},"4":{"start":"08:30","end":"17:30"}}'::jsonb));
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FUG';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='FUG';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'FUG-'||slot,'FUG',left(slot,1),right(slot,1)::integer,'สาย '||left(slot,1)||' · ทีม '||right(slot,1),school,c->'schoolLogos'->>school,'approved_upper_girls',row_number() OVER ()
 FROM (VALUES('A1','โรงเรียนบ้านโนนเมือง'),('A2','โรงเรียนบ้านโนนม่วง'),('A3','โรงเรียนบ้านโนนไหมโนนศิลา'),('B1','โรงเรียนบ้านภูพระโนนผักหวาน'),('B2','โรงเรียนบ้านหนองกุงศรีโพธิ์ศรีสมพร'),('C1','โรงเรียนบ้านหนองด้วงวังประทุมและโรงเรียนซำขอนแก่นวิทย์'),('C2','โรงเรียนบ้านโนนสวรรค์ชัยมงคล'),('D1','โรงเรียนบ้านโนนสวาทหนองไพบูลย์'),('D2','โรงเรียนบ้านท่าอุทัย')) x(slot,school);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'FUG-'||lpad(n::text,2,'0'),'FUG',d,t::time,(t::time+make_interval(mins=>duration))::time,duration,stage,CASE stage WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),f,ht.id,at.id,h,a,true,'approved_upper_girls',n
 FROM (VALUES
 (1,1,'12:25',30,'group','A','สาย A · ทีม 1','สาย A · ทีม 2','F4'),
 (2,1,'11:00',30,'group','A','สาย A · ทีม 1','สาย A · ทีม 3','F4'),
 (3,1,'13:15',30,'group','A','สาย A · ทีม 2','สาย A · ทีม 3','F4'),
 (4,1,'11:55',30,'group','B','สาย B · ทีม 1','สาย B · ทีม 2','F4'),
 (5,1,'14:45',30,'group','C','สาย C · ทีม 1','สาย C · ทีม 2','F4'),
 (6,1,'16:20',30,'group','D','สาย D · ทีม 1','สาย D · ทีม 2','F4'),
 (7,2,'14:20',30,'quarter','','อันดับ 1 สาย A','อันดับ 2 สาย B','F4'),
 (8,2,'13:50',30,'quarter','','อันดับ 2 สาย A','อันดับ 1 สาย B','F4'),
 (9,1,'17:00',30,'quarter','','อันดับ 1 สาย C','อันดับ 2 สาย D','F4'),
 (10,2,'17:00',30,'quarter','','อันดับ 2 สาย C','อันดับ 1 สาย D','F4'),
 (11,3,'09:30',40,'semi','','ชนะ FUG-07','ชนะ FUG-08','F4'),
 (12,3,'14:15',40,'semi','','ชนะ FUG-09','ชนะ FUG-10','F4'),
 (13,4,'15:30',40,'third','','แพ้ FUG-11','แพ้ FUG-12','F3'),
 (14,4,'15:30',40,'final','','ชนะ FUG-11','ชนะ FUG-12','F2')) x(n,d,t,duration,stage,g,h,a,f)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='FUG' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='FUG' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FUG';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
