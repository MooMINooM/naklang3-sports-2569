-- Fixed ten-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=72 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='PUG' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing petanque primary girls results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'PUG';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('PUG',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='PUG'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='PUG'),'assignment',c#>'{groupDraw,assignments,petanque:upper:girls}','scheduleTeams',c#>'{scheduleTeams,petanque:upper:girls}')));
 c := jsonb_set(c,'{groupDraw,assignments,petanque:upper:girls}','{"A1":"3","A2":"2","A3":"4","B1":"10","B2":"5","C1":"1","C2":"8","D1":"7","D2":"9","D3":"6"}');
 c := jsonb_set(c,'{scheduleTeams,petanque:upper:girls}','["3","2","4","10","5","1","8","7","9","6"]');
 c := jsonb_set(c,'{roster,petanque:upper:girls}','""');
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='PUG';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='PUG';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'PUG-'||slot,'PUG',left(slot,1),right(slot,1)::integer,'สาย '||left(slot,1)||' · ทีม '||right(slot,1),c->'teamNumbers'->>number,c->'schoolLogos'->>(c->'teamNumbers'->>number),'approved_petanque_primary_girls',row_number() OVER ()
 FROM (VALUES('A1','3'),('A2','2'),('A3','4'),('B1','10'),('B2','5'),('C1','1'),('C2','8'),('D1','7'),('D2','9'),('D3','6')) x(slot,number);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'PUG-'||lpad(n::text,2,'0'),'PUG',NULL::integer,NULL::time,NULL::time,duration,stage,CASE stage WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),f,ht.id,at.id,h,a,true,'approved_petanque_primary_girls',n
 FROM (VALUES
 (1,NULL,NULL,60,'group','A','สาย A · ทีม 1','สาย A · ทีม 2','P2'),
 (2,NULL,NULL,60,'group','A','สาย A · ทีม 1','สาย A · ทีม 3','P2'),
 (3,NULL,NULL,60,'group','A','สาย A · ทีม 2','สาย A · ทีม 3','P2'),
 (4,NULL,NULL,60,'group','B','สาย B · ทีม 1','สาย B · ทีม 2','P2'),
 (5,NULL,NULL,60,'group','C','สาย C · ทีม 1','สาย C · ทีม 2','P2'),
 (6,NULL,NULL,60,'group','D','สาย D · ทีม 1','สาย D · ทีม 2','P2'),
 (7,NULL,NULL,60,'group','D','สาย D · ทีม 1','สาย D · ทีม 3','P2'),
 (8,NULL,NULL,60,'group','D','สาย D · ทีม 2','สาย D · ทีม 3','P2'),
 (9,NULL,NULL,60,'quarter','','อันดับ 1 สาย A','อันดับ 2 สาย B','P2'),
 (10,NULL,NULL,60,'quarter','','อันดับ 2 สาย A','อันดับ 1 สาย B','P2'),
 (11,NULL,NULL,60,'quarter','','อันดับ 1 สาย C','อันดับ 2 สาย D','P2'),
 (12,NULL,NULL,60,'quarter','','อันดับ 2 สาย C','อันดับ 1 สาย D','P2'),
 (13,NULL,NULL,60,'semi','','ชนะ PUG-09','ชนะ PUG-10','P2'),
 (14,NULL,NULL,60,'semi','','ชนะ PUG-11','ชนะ PUG-12','P2'),
 (15,NULL,NULL,60,'third','','แพ้ PUG-13','แพ้ PUG-14','P2'),
 (16,NULL,NULL,60,'final','','ชนะ PUG-13','ชนะ PUG-14','P2')) x(n,d,t,duration,stage,g,h,a,f)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='PUG' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='PUG' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'PUG';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_events SET level_name='ประถม' WHERE import_id=k AND sport='petanque' AND level='upper';
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
