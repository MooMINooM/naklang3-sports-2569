-- Fixed nine-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=59 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FUB' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing football upper boys results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FUB';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('FUB',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='FUB'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='FUB'),'assignment',c#>'{groupDraw,assignments,football:upper:boys}','scheduleTeams',c#>'{scheduleTeams,football:upper:boys}')));
 c := jsonb_set(c,'{groupDraw,assignments,football:upper:boys}','{"A1":"6","A2":"2","A3":"4","B1":"7","B2":"8","C1":"3","C2":"9","D1":"5","D2":"1"}');
 c := jsonb_set(c,'{scheduleTeams,football:upper:boys}','["6","2","4","7","8","3","9","5","1"]');
 c := jsonb_set(c,'{roster,football:upper:boys}','""');
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FUB';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='FUB';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'FUB-'||slot,'FUB',left(slot,1),right(slot,1)::integer,'สาย '||left(slot,1)||' · ทีม '||right(slot,1),school,c->'schoolLogos'->>school,'approved_upper_boys',row_number() OVER ()
 FROM (VALUES('A1','โรงเรียนบ้านโนนสวาทหนองไพบูลย์'),('A2','โรงเรียนบ้านโนนม่วง'),('A3','โรงเรียนบ้านโนนสวรรค์ชัยมงคล'),('B1','โรงเรียนบ้านหนองกุงศรีโพธิ์ศรีสมพร'),('B2','โรงเรียนบ้านภูพระโนนผักหวาน'),('C1','โรงเรียนบ้านหนองด้วงวังประทุมและโรงเรียนซำขอนแก่นวิทย์'),('C2','โรงเรียนบ้านโนนเมือง'),('D1','โรงเรียนบ้านโนนไหมโนนศิลา'),('D2','โรงเรียนบ้านท่าอุทัย')) x(slot,school);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'FUB-'||lpad(n::text,2,'0'),'FUB',d,t::time,(t::time+make_interval(mins=>duration))::time,duration,stage,CASE stage WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),f,ht.id,at.id,h,a,true,'approved_upper_boys',n
 FROM (VALUES
 (1,3,'11:00',30,'group','A','สาย A · ทีม 1','สาย A · ทีม 2','F4'),
 (2,2,'11:00',30,'group','A','สาย A · ทีม 1','สาย A · ทีม 3','F4'),
 (3,2,'15:05',30,'group','A','สาย A · ทีม 2','สาย A · ทีม 3','F4'),
 (4,3,'12:30',30,'group','B','สาย B · ทีม 1','สาย B · ทีม 2','F4'),
 (5,3,'08:30',30,'group','C','สาย C · ทีม 1','สาย C · ทีม 2','F4'),
 (6,3,'09:00',30,'group','D','สาย D · ทีม 1','สาย D · ทีม 2','F4'),
 (7,3,'13:30',30,'quarter','','อันดับ 1 สาย A','อันดับ 2 สาย B','F4'),
 (8,3,'13:00',30,'quarter','','อันดับ 2 สาย A','อันดับ 1 สาย B','F4'),
 (9,4,'09:10',30,'quarter','','อันดับ 1 สาย C','อันดับ 2 สาย D','F4'),
 (10,4,'08:40',30,'quarter','','อันดับ 2 สาย C','อันดับ 1 สาย D','F3'),
 (11,4,'10:20',40,'semi','','ชนะ FUB-07','ชนะ FUB-08','F2'),
 (12,4,'10:10',40,'semi','','ชนะ FUB-09','ชนะ FUB-10','F4'),
 (13,4,'14:50',40,'third','','แพ้ FUB-11','แพ้ FUB-12','F4'),
 (14,4,'14:50',40,'final','','ชนะ FUB-11','ชนะ FUB-12','F2')) x(n,d,t,duration,stage,g,h,a,f)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='FUB' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='FUB' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FUB';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
