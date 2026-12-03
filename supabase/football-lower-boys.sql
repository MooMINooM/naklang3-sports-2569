-- Fixed nine-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=57 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FLB' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing football lower boys results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FLB';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('FLB',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='FLB'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='FLB'),'assignment',c#>'{groupDraw,assignments,football:lower:boys}','scheduleTeams',c#>'{scheduleTeams,football:lower:boys}')));
 c := jsonb_set(c,'{groupDraw,assignments,football:lower:boys}','{"A1":"8","A2":"5","A3":"6","B1":"1","B2":"10","C1":"4","C2":"7","D1":"2","D2":"3"}');
 c := jsonb_set(c,'{scheduleTeams,football:lower:boys}','["8","5","6","1","10","4","7","2","3"]');
 c := jsonb_set(c,'{roster,football:lower:boys}','""');
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FLB';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='FLB';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'FLB-'||slot,'FLB',left(slot,1),right(slot,1)::integer,'สาย '||left(slot,1)||' · ทีม '||right(slot,1),c->'teamNumbers'->>number,c->'schoolLogos'->>(c->'teamNumbers'->>number),'approved_lower_boys',row_number() OVER ()
 FROM (VALUES('A1','8'),('A2','5'),('A3','6'),('B1','1'),('B2','10'),('C1','4'),('C2','7'),('D1','2'),('D2','3')) x(slot,number);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'FLB-'||lpad(n::text,2,'0'),'FLB',d,t::time,(t::time+make_interval(mins=>duration))::time,duration,stage,CASE stage WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),'F2',ht.id,at.id,h,a,true,'approved_lower_boys',n
 FROM (VALUES
 (1,2,'10:20',30,'group','A','สาย A · ทีม 1','สาย A · ทีม 2'),
 (2,2,'10:50',30,'group','A','สาย A · ทีม 1','สาย A · ทีม 3'),
 (3,2,'11:20',30,'group','A','สาย A · ทีม 2','สาย A · ทีม 3'),
 (4,2,'11:50',30,'group','B','สาย B · ทีม 1','สาย B · ทีม 2'),
 (5,2,'12:20',30,'group','C','สาย C · ทีม 1','สาย C · ทีม 2'),
 (6,2,'12:50',30,'group','D','สาย D · ทีม 1','สาย D · ทีม 2'),
 (7,3,'08:30',30,'quarter','','อันดับ 1 สาย A','อันดับ 2 สาย B'),
 (8,3,'09:00',30,'quarter','','อันดับ 2 สาย A','อันดับ 1 สาย B'),
 (9,3,'09:30',30,'quarter','','อันดับ 1 สาย C','อันดับ 2 สาย D'),
 (10,3,'10:00',30,'quarter','','อันดับ 2 สาย C','อันดับ 1 สาย D'),
 (11,3,'10:30',40,'semi','','ชนะ FLB-07','ชนะ FLB-08'),
 (12,3,'11:10',40,'semi','','ชนะ FLB-09','ชนะ FLB-10'),
 (13,3,'11:50',40,'third','','แพ้ FLB-11','แพ้ FLB-12'),
 (14,3,'12:30',40,'final','','ชนะ FLB-11','ชนะ FLB-12')) x(n,d,t,duration,stage,g,h,a)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='FLB' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='FLB' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FLB';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
