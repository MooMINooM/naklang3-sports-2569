-- Fixed ten-team bracket approved 2026-12-03. No synthetic bye fixtures.
DO $$
DECLARE k uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; c jsonb; before_other text; after_other text;
BEGIN
 SELECT config INTO c FROM public.sports_naklang3_runtime WHERE import_id=k AND version=67 FOR UPDATE;
 IF c IS NULL THEN RAISE EXCEPTION 'Schedule version changed; review before applying'; END IF;
 IF EXISTS(SELECT 1 FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='TUB' AND home_score IS NOT NULL) THEN RAISE EXCEPTION 'Existing takraw primary boys results require review'; END IF;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO before_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'TUB';
 c := jsonb_set(c,'{fixedEventBackups}',coalesce(c->'fixedEventBackups','{}') || jsonb_build_object('TUB',jsonb_build_object('matches',(SELECT jsonb_agg(to_jsonb(m)) FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id='TUB'),'teams',(SELECT jsonb_agg(to_jsonb(t)) FROM public.sports_naklang3_teams t WHERE import_id=k AND event_id='TUB'),'assignment',c#>'{groupDraw,assignments,takraw:upper:boys}','scheduleTeams',c#>'{scheduleTeams,takraw:upper:boys}')));
 c := jsonb_set(c,'{groupDraw,assignments,takraw:upper:boys}','{"A1":"9","A2":"5","A3":"10","B1":"1","B2":"3","C1":"4","C2":"6","D1":"7","D2":"2","D3":"8"}');
 c := jsonb_set(c,'{scheduleTeams,takraw:upper:boys}','["9","5","10","1","3","4","6","7","2","8"]');
 c := jsonb_set(c,'{roster,takraw:upper:boys}','""');
 DELETE FROM public.sports_naklang3_matches WHERE import_id=k AND event_id='TUB';
 DELETE FROM public.sports_naklang3_teams WHERE import_id=k AND event_id='TUB';
 INSERT INTO public.sports_naklang3_teams(import_id,id,event_id,group_code,slot_number,placeholder,school_name,logo_url,source_sheet,source_row)
 SELECT k,'TUB-'||slot,'TUB',left(slot,1),right(slot,1)::integer,'สาย '||left(slot,1)||' · ทีม '||right(slot,1),c->'teamNumbers'->>number,c->'schoolLogos'->>(c->'teamNumbers'->>number),'approved_takraw_primary_boys',row_number() OVER ()
 FROM (VALUES('A1','9'),('A2','5'),('A3','10'),('B1','1'),('B2','3'),('C1','4'),('C2','6'),('D1','7'),('D2','2'),('D3','8')) x(slot,number);
 INSERT INTO public.sports_naklang3_matches(import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 SELECT k,'TUB-'||lpad(n::text,2,'0'),'TUB',NULL::integer,NULL::time,NULL::time,duration,stage,CASE stage WHEN 'group' THEN 'แบ่งกลุ่ม' WHEN 'quarter' THEN 'รอบ 8 ทีม' WHEN 'semi' THEN 'รองชนะเลิศ' WHEN 'third' THEN 'ชิงอันดับ 3' ELSE 'ชิงชนะเลิศ' END,nullif(g,''),f,ht.id,at.id,h,a,true,'approved_takraw_primary_boys',n
 FROM (VALUES
 (1,NULL,NULL,45,'group','A','สาย A · ทีม 1','สาย A · ทีม 2','T1'),
 (2,NULL,NULL,45,'group','A','สาย A · ทีม 1','สาย A · ทีม 3','T1'),
 (3,NULL,NULL,45,'group','A','สาย A · ทีม 2','สาย A · ทีม 3','T1'),
 (4,NULL,NULL,45,'group','B','สาย B · ทีม 1','สาย B · ทีม 2','T1'),
 (5,NULL,NULL,45,'group','C','สาย C · ทีม 1','สาย C · ทีม 2','T1'),
 (6,NULL,NULL,45,'group','D','สาย D · ทีม 1','สาย D · ทีม 2','T1'),
 (7,NULL,NULL,45,'group','D','สาย D · ทีม 1','สาย D · ทีม 3','T1'),
 (8,NULL,NULL,45,'group','D','สาย D · ทีม 2','สาย D · ทีม 3','T1'),
 (9,NULL,NULL,45,'quarter','','อันดับ 1 สาย A','อันดับ 2 สาย B','T1'),
 (10,NULL,NULL,45,'quarter','','อันดับ 2 สาย A','อันดับ 1 สาย B','T1'),
 (11,NULL,NULL,45,'quarter','','อันดับ 1 สาย C','อันดับ 2 สาย D','T1'),
 (12,NULL,NULL,45,'quarter','','อันดับ 2 สาย C','อันดับ 1 สาย D','T1'),
 (13,NULL,NULL,45,'semi','','ชนะ TUB-09','ชนะ TUB-10','T1'),
 (14,NULL,NULL,45,'semi','','ชนะ TUB-11','ชนะ TUB-12','T1'),
 (15,NULL,NULL,45,'third','','แพ้ TUB-13','แพ้ TUB-14','T1'),
 (16,NULL,NULL,45,'final','','ชนะ TUB-13','ชนะ TUB-14','T1')) x(n,d,t,duration,stage,g,h,a,f)
 LEFT JOIN public.sports_naklang3_teams ht ON ht.import_id=k AND ht.event_id='TUB' AND ht.placeholder=h
 LEFT JOIN public.sports_naklang3_teams at ON at.import_id=k AND at.event_id='TUB' AND at.placeholder=a;
 SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY id)::text) INTO after_other FROM public.sports_naklang3_matches m WHERE import_id=k AND event_id<>'TUB';
 IF before_other IS DISTINCT FROM after_other THEN RAISE EXCEPTION 'Unrelated matches changed'; END IF;
 UPDATE public.sports_naklang3_events SET level_name='ประถม' WHERE import_id=k AND sport='takraw' AND level='upper';
 UPDATE public.sports_naklang3_runtime SET config=c,version=version+1 WHERE import_id=k;
END $$;
