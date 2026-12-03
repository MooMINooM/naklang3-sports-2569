-- Fixed seven-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=55 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FKB' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing football KG boys results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FKB';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('FKB',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='FKB'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='FKB'),'assignment',c#>'{groupDraw,assignments,football:kg:boys}','scheduleTeams',c#>'{scheduleTeams,football:kg:boys}')));
 c := jsonb_set(c,'{groupDraw,assignments,football:kg:boys}','{"A1":"2","A2":"4","B1":"8","B2":"7","C1":"10","C2":"6","D1":"5"}');
 c := jsonb_set(c,'{scheduleTeams,football:kg:boys}','["2","4","8","7","10","6","5"]');
 c := jsonb_set(c,'{roster,football:kg:boys}','""');
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='FKB';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='FKB';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'FKB-'||slot,'FKB',left(slot,1),right(slot,1)::integer,'สาย '||left(slot,1)||' · ทีม '||right(slot,1),c->'teamNumbers'->>number,c->'schoolLogos'->>(c->'teamNumbers'->>number),'approved_kg_boys',row_number() OVER ()
 FROM (VALUES('A1','2'),('A2','4'),('B1','8'),('B2','7'),('C1','10'),('C2','6'),('D1','5')) x(slot,number);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'FKB-'||lpad(n::text,2,'0'),'FKB',3,t::time,(t::time+make_interval(mins=>duration))::time,duration,stage,CASE stage WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),'F1',ht.id,at.id,h,a,true,'approved_kg_boys',n
 FROM (VALUES
 (1,'08:30',30,'group','A','สาย A · ทีม 1','สาย A · ทีม 2'),
 (2,'09:00',30,'group','B','สาย B · ทีม 1','สาย B · ทีม 2'),
 (3,'09:30',30,'group','C','สาย C · ทีม 1','สาย C · ทีม 2'),
 (4,'10:00',30,'quarter','','อันดับ 1 สาย A','อันดับ 2 สาย B'),
 (5,'10:30',30,'quarter','','อันดับ 2 สาย A','อันดับ 1 สาย B'),
 (6,'11:00',30,'quarter','','อันดับ 2 สาย C','สาย D · ทีม 1'),
 (7,'11:30',40,'semi','','ชนะ FKB-04','ชนะ FKB-05'),
 (8,'12:10',40,'semi','','อันดับ 1 สาย C','ชนะ FKB-06'),
 (9,'12:50',40,'third','','แพ้ FKB-07','แพ้ FKB-08'),
 (10,'13:30',40,'final','','ชนะ FKB-07','ชนะ FKB-08')) x(n,t,duration,stage,g,h,a)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='FKB' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='FKB' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'FKB';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
