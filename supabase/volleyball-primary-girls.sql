-- Fixed nine-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=64 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='VUG' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing volleyball primary girls results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'VUG';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('VUG',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='VUG'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='VUG'),'assignment',c#>'{groupDraw,assignments,volleyball:upper:girls}','scheduleTeams',c#>'{scheduleTeams,volleyball:upper:girls}')));
 c := jsonb_set(c,'{groupDraw,assignments,volleyball:upper:girls}','{"A1":"2","A2":"3","A3":"8","B1":"7","B2":"9","C1":"5","C2":"1","D1":"6","D2":"4"}');
 c := jsonb_set(c,'{scheduleTeams,volleyball:upper:girls}','["2","3","8","7","9","5","1","6","4"]');
 c := jsonb_set(c,'{roster,volleyball:upper:girls}','""');
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='VUG';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='VUG';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'VUG-'||slot,'VUG',left(slot,1),right(slot,1)::integer,'สาย '||left(slot,1)||' · ทีม '||right(slot,1),school,c->'schoolLogos'->>school,'approved_volley_primary_girls',row_number() OVER ()
 FROM (VALUES('A1','โรงเรียนบ้านโนนม่วง'),('A2','โรงเรียนซำขอนแก่นวิทย์และโรงเรียนบ้านหนองด้วงวังประทุม'),('A3','โรงเรียนบ้านภูพระโนนผักหวาน'),('B1','โรงเรียนบ้านหนองกุงศรีโพธิ์ศรีสมพร'),('B2','โรงเรียนบ้านโนนเมือง'),('C1','โรงเรียนบ้านโนนไหมโนนศิลา'),('C2','โรงเรียนบ้านท่าอุทัย'),('D1','โรงเรียนบ้านโนนสวาทหนองไพบูลย์'),('D2','โรงเรียนบ้านโนนสวรรค์ชัยมงคล')) x(slot,school);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'VUG-'||lpad(n::text,2,'0'),'VUG',NULL::integer,NULL::time,NULL::time,duration,stage,CASE stage WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),f,ht.id,at.id,h,a,true,'approved_volley_primary_girls',n
 FROM (VALUES
 (1,NULL,NULL,60,'group','A','สาย A · ทีม 1','สาย A · ทีม 2','V1'),
 (2,NULL,NULL,60,'group','A','สาย A · ทีม 1','สาย A · ทีม 3','V1'),
 (3,NULL,NULL,60,'group','A','สาย A · ทีม 2','สาย A · ทีม 3','V1'),
 (4,NULL,NULL,60,'group','B','สาย B · ทีม 1','สาย B · ทีม 2','V1'),
 (5,NULL,NULL,60,'group','C','สาย C · ทีม 1','สาย C · ทีม 2','V1'),
 (6,NULL,NULL,60,'group','D','สาย D · ทีม 1','สาย D · ทีม 2','V1'),
 (7,NULL,NULL,60,'quarter','','อันดับ 1 สาย A','อันดับ 2 สาย B','V1'),
 (8,NULL,NULL,60,'quarter','','อันดับ 2 สาย A','อันดับ 1 สาย B','V1'),
 (9,NULL,NULL,60,'quarter','','อันดับ 1 สาย C','อันดับ 2 สาย D','V1'),
 (10,NULL,NULL,60,'quarter','','อันดับ 2 สาย C','อันดับ 1 สาย D','V1'),
 (11,NULL,NULL,60,'semi','','ชนะ VUG-07','ชนะ VUG-08','V1'),
 (12,NULL,NULL,60,'semi','','ชนะ VUG-09','ชนะ VUG-10','V1'),
 (13,NULL,NULL,60,'third','','แพ้ VUG-11','แพ้ VUG-12','V1'),
 (14,NULL,NULL,60,'final','','ชนะ VUG-11','ชนะ VUG-12','V1')) x(n,d,t,duration,stage,g,h,a,f)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='VUG' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='VUG' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'VUG';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
