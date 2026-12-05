-- crew_conflicts: same rule as v_crew_clashes, which ignores cancelled projects on
-- both sides. An event of a cancelled project has nothing to clash with.
create or replace function public.crew_conflicts(p_event_id uuid)
returns table (member_id uuid, slot_id uuid, other_event_id uuid, other_event_name text,
               other_project_id uuid, other_project_name text, other_date date,
               other_start time, other_end time, same_project boolean)
language plpgsql stable security definer set search_path = '' as $$
declare ev public.events%rowtype;
begin
  select * into ev from public.events where events.id = p_event_id;
  if not found or not public.has_studio_role(ev.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'event not found';
  end if;
  if ev.date is null
     or exists (select 1 from public.projects p where p.id = ev.project_id and p.status = 'cancelled') then
    return;
  end if;
  return query
    select ec.team_member_id, ec.id, e2.id, e2.name, p2.id, p2.name, e2.date,
           e2.start_time, e2.end_time, (p2.id = ev.project_id)
    from public.event_crew ec
    join public.events e2 on e2.id = ec.event_id
    join public.projects p2 on p2.id = e2.project_id and p2.status <> 'cancelled'
    where ec.studio_id = ev.studio_id
      and ec.team_member_id is not null
      and e2.date = ev.date
      and e2.id <> ev.id
      and public.events_conflict(ev.project_id, ev.start_time, ev.end_time,
                                 e2.project_id, e2.start_time, e2.end_time)
    order by e2.name;
end $$;
