-- Fixed eight-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=63 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='VUB' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing volleyball primary boys results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'VUB';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('VUB',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='VUB'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='VUB'),'assignment',c#>'{groupDraw,assignments,volleyball:upper:boys}','scheduleTeams',c#>'{scheduleTeams,volleyball:upper:boys}')));
 c := jsonb_set(c,'{groupDraw,assignments,volleyball:upper:boys}','{"A2":"2","A3":"9","B1":"6","B2":"8","C1":"1","C2":"7","D1":"4","D2":"5"}');
 c := jsonb_set(c,'{scheduleTeams,volleyball:upper:boys}','["2","9","6","8","1","7","4","5"]');
 c := jsonb_set(c,'{roster,volleyball:upper:boys}','""');
 c := jsonb_set(c,'{settings,eventDayWindows}',coalesce(c#>'{settings,eventDayWindows}','{}') || jsonb_build_object('volleyball:upper:boys','{"1":{"start":"11:00","end":"17:30"},"2":{"start":"08:30","end":"17:30"},"3":{"start":"08:30","end":"15:00"},"4":{"start":"08:30","end":"17:30"}}'::jsonb));
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='VUB';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='VUB';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'VUB-'||slot,'VUB',left(slot,1),right(slot,1)::integer,'สาย '||left(slot,1)||' · ทีม '||right(slot,1),school,c->'schoolLogos'->>school,'approved_volley_primary_boys',row_number() OVER ()
 FROM (VALUES('A2','โรงเรียนบ้านโนนม่วง'),('A3','โรงเรียนบ้านโนนเมือง'),('B1','โรงเรียนบ้านโนนสวาทหนองไพบูลย์'),('B2','โรงเรียนบ้านภูพระโนนผักหวาน'),('C1','โรงเรียนบ้านท่าอุทัย'),('C2','โรงเรียนบ้านหนองกุงศรีโพธิ์ศรีสมพร'),('D1','โรงเรียนบ้านโนนสวรรค์ชัยมงคล'),('D2','โรงเรียนบ้านโนนไหมโนนศิลา')) x(slot,school);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'VUB-'||lpad(n::text,2,'0'),'VUB',NULL::integer,NULL::time,NULL::time,duration,stage,CASE stage WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),f,ht.id,at.id,h,a,true,'approved_volley_primary_boys',n
 FROM (VALUES
 (1,NULL,NULL,60,'group','A','สาย A · ทีม 2','สาย A · ทีม 3','V1'),
 (2,NULL,NULL,60,'group','B','สาย B · ทีม 1','สาย B · ทีม 2','V1'),
 (3,NULL,NULL,60,'group','C','สาย C · ทีม 1','สาย C · ทีม 2','V1'),
 (4,NULL,NULL,60,'group','D','สาย D · ทีม 1','สาย D · ทีม 2','V1'),
 (5,NULL,NULL,60,'quarter','','อันดับ 1 สาย A','อันดับ 2 สาย B','V1'),
 (6,NULL,NULL,60,'quarter','','อันดับ 2 สาย A','อันดับ 1 สาย B','V1'),
 (7,NULL,NULL,60,'quarter','','อันดับ 1 สาย C','อันดับ 2 สาย D','V1'),
 (8,NULL,NULL,60,'quarter','','อันดับ 2 สาย C','อันดับ 1 สาย D','V1'),
 (9,NULL,NULL,60,'semi','','ชนะ VUB-05','ชนะ VUB-06','V1'),
 (10,NULL,NULL,60,'semi','','ชนะ VUB-07','ชนะ VUB-08','V1'),
 (11,NULL,NULL,60,'third','','แพ้ VUB-09','แพ้ VUB-10','V1'),
 (12,NULL,NULL,60,'final','','ชนะ VUB-09','ชนะ VUB-10','V1')) x(n,d,t,duration,stage,g,h,a,f)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='VUB' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='VUB' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'VUB';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_events SET level_name='ประถม' WHERE import_id=k AND sport='volleyball' AND level='upper';
 c := jsonb_set(c,'{scheduleTimeBackup20261203}',(SELECT jsonb_agg(jsonb_build_object('id',id,'day',day,'start',start_time,'end',end_time) ORDER BY id) FROM public.sports_naklang3_matches WHERE import_id=k));
 UPDATE public.sports_naklang3_matches SET day=NULL,start_time=NULL,end_time=NULL WHERE import_id=k;
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
