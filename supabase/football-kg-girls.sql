-- Fixed seven-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=56 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FKG' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing football KG girls results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FKG';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('FKG',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='FKG'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='FKG'),'assignment',c#>'{groupDraw,assignments,football:kg:girls}','scheduleTeams',c#>'{scheduleTeams,football:kg:girls}')));
 c := jsonb_set(c,'{groupDraw,assignments,football:kg:girls}','{"A2":"9","A3":"2","B2":"5","C1":"3","C2":"8","D1":"4","D2":"7"}');
 c := jsonb_set(c,'{scheduleTeams,football:kg:girls}','["9","2","5","3","8","4","7"]');
 c := jsonb_set(c,'{roster,football:kg:girls}','""');
 c := jsonb_set(c,'{jointTeams,football:kg:girls}','{"members":["3","9"],"coordinator":"9","name":"โรงเรียนซำขอนแก่นวิทย์ + โรงเรียนบ้านหนองด้วงวังประทุม"}');
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FKG';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='FKG';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'FKG-'||slot,'FKG',left(slot,1),right(slot,1)::integer,'สาย '||left(slot,1)||' · ทีม '||right(slot,1),school,c->'schoolLogos'->>school,'approved_kg_girls',row_number() OVER ()
 FROM (VALUES('A2','โรงเรียนบ้านโนนเมือง'),('A3','โรงเรียนบ้านโนนม่วง'),('B2','โรงเรียนบ้านโนนไหมโนนศิลา'),('C1','โรงเรียนซำขอนแก่นวิทย์ + โรงเรียนบ้านหนองด้วงวังประทุม'),('C2','โรงเรียนบ้านภูพระโนนผักหวาน'),('D1','โรงเรียนบ้านโนนสวรรค์ชัยมงคล'),('D2','โรงเรียนบ้านหนองกุงศรีโพธิ์ศรีสมพร')) x(slot,school);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'FKG-'||lpad(n::text,2,'0'),'FKG',2,t::time,(t::time+make_interval(mins=>duration))::time,duration,stage,CASE stage WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),'F1',ht.id,at.id,h,a,true,'approved_kg_girls',n
 FROM (VALUES
 (1,'08:30',30,'group','A','สาย A · ทีม 2','สาย A · ทีม 3'),
 (2,'09:00',30,'group','C','สาย C · ทีม 1','สาย C · ทีม 2'),
 (3,'09:30',30,'group','D','สาย D · ทีม 1','สาย D · ทีม 2'),
 (4,'10:00',30,'quarter','','อันดับ 2 สาย A','สาย B · ทีม 2'),
 (5,'10:30',30,'quarter','','อันดับ 1 สาย C','อันดับ 2 สาย D'),
 (6,'11:00',30,'quarter','','อันดับ 2 สาย C','อันดับ 1 สาย D'),
 (7,'11:30',40,'semi','','อันดับ 1 สาย A','ชนะ FKG-04'),
 (8,'12:10',40,'semi','','ชนะ FKG-05','ชนะ FKG-06'),
 (9,'12:50',40,'third','','แพ้ FKG-07','แพ้ FKG-08'),
 (10,'13:30',40,'final','','ชนะ FKG-07','ชนะ FKG-08')) x(n,t,duration,stage,g,h,a)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='FKG' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='FKG' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FKG';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
