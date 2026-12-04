begin;
do $$
declare imp uuid := '48ed94aa-2fff-57fe-a1ba-884e3fe3e7d9'; v bigint; before_other text; after_other text; backup jsonb;
begin
 select version into v from sports_naklang3_runtime where import_id=imp for update;
 if v<>76 then raise exception 'Runtime changed: %',v; end if;
 if (select count(*) from sports_naklang3_matches where import_id=imp and event_id in ('FMB','FMG','VMB','VMG','TMB','TMG','PMB','PMG'))<>64 then raise exception 'Unexpected middle match count'; end if;
 if exists(select 1 from sports_naklang3_matches where import_id=imp and event_id in ('FMB','FMG','VMB','VMG','TMB','TMG','PMB','PMG') and (home_score is not null or away_score is not null)) then raise exception 'Results already entered'; end if;
 select md5(jsonb_agg(to_jsonb(m) order by id)::text) into before_other from sports_naklang3_matches m where import_id=imp and event_id not in ('FMB','FMG','VMB','VMG','TMB','TMG','PMB','PMG');
 select jsonb_agg(to_jsonb(m) order by id) into backup from sports_naklang3_matches m where import_id=imp and event_id in ('FMB','FMG','VMB','VMG','TMB','TMG','PMB','PMG');
 update sports_naklang3_runtime set config=jsonb_set(config,'{middleTwoGroupBackup20261204}',backup),version=version+1 where import_id=imp;
 delete from sports_naklang3_matches where import_id=imp and event_id in ('FMB','FMG','VMB','VMG','TMB','TMG','PMB','PMG');
 insert into sports_naklang3_matches (import_id,id,event_id,day,start_time,end_time,duration_minutes,stage,stage_name,group_code,field_id,home_team_id,away_team_id,home_label,away_label,published,source_sheet,source_row)
 select imp,e.id||'-'||lpad(x.n::text,2,'0'),e.id,null,null,null,
 case when e.sport='football' then case when x.n<=2 then 30 else 40 end when e.sport='takraw' then 45 else 60 end,
 x.stage,x.title,x.grp,
 case e.sport when 'football' then 'F4' when 'volleyball' then 'V2' when 'takraw' then case e.type when 'boys' then 'T1' else 'T2' end else case e.type when 'boys' then 'P1' else 'P2' end end,
 case when x.n<=2 then e.id||'-'||case when x.n=1 then '1' else '3' end end,
 case when x.n<=2 then e.id||'-'||case when x.n=1 then '2' else '4' end end,
 replace(x.home,'EVENT',e.id),replace(x.away,'EVENT',e.id),true,'มัธยม 2 สาย ไขว้รอบรองชนะเลิศ',x.n
 from sports_naklang3_events e cross join (values
 (1,'group','แบ่งกลุ่ม','A','ทีม 1','ทีม 2'),
 (2,'group','แบ่งกลุ่ม','B','ทีม 3','ทีม 4'),
 (3,'semi','รองชนะเลิศ',null,'อันดับ 1 สาย A','อันดับ 2 สาย B'),
 (4,'semi','รองชนะเลิศ',null,'อันดับ 1 สาย B','อันดับ 2 สาย A'),
 (5,'third','ชิงอันดับ 3',null,'แพ้ EVENT-03','แพ้ EVENT-04'),
 (6,'final','ชิงชนะเลิศ',null,'ชนะ EVENT-03','ชนะ EVENT-04')
 ) x(n,stage,title,grp,home,away)
 where e.import_id=imp and e.id in ('FMB','FMG','VMB','VMG','TMB','TMG','PMB','PMG');
 select md5(jsonb_agg(to_jsonb(m) order by id)::text) into after_other from sports_naklang3_matches m where import_id=imp and event_id not in ('FMB','FMG','VMB','VMG','TMB','TMG','PMB','PMG');
 if before_other is distinct from after_other then raise exception 'Other events changed'; end if;
 if (select count(*) from sports_naklang3_matches where import_id=imp)<>214 then raise exception 'Unexpected total'; end if;
end $$;
commit;
