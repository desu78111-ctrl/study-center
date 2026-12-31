-- 멘토는 자기 멘티의 상담 기록·상담 요청·주간 기록만 보고 쓰게 합니다. 원장·부원장(admin)은 전부 봅니다.
-- 데스크 전용 Supabase 프로젝트의 SQL Editor에서 실행하세요. 다시 실행해도 안전하고, 기록은 지우거나 바꾸지 않습니다.
-- bestian_mentor_setup.sql 다음에 실행합니다 (그 파일을 다시 실행했다면 이 파일도 꼭 다시 실행하세요).
begin;

-- 1) 로그인 계정 ↔ 담당 멘토(배정 명단의 멘토 id). 원장님만 바꿀 수 있습니다.
alter table public.bestian_staff add column if not exists mentor_id text;
update public.bestian_staff f set mentor_id = (
    select min(m.id) from public.bestian_mc_docs m where m.col = 'mentors' and position(btrim(f.name) in m.data ->> 'name') > 0)
  where f.mentor_id is null and f.role = 'mentor' and f.status = 'approved' and char_length(btrim(f.name)) > 1
    and (select count(*) from public.bestian_mc_docs m where m.col = 'mentors' and position(btrim(f.name) in m.data ->> 'name') > 0) = 1;

create or replace function public.bestian_me() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('email', email, 'name', name, 'role', role, 'mentor_id', mentor_id)
  from public.bestian_staff where email = public.bestian_my_email() and active
$$;

-- 2) 이 기록이 내 멘티의 것인지. 학생 번호(sid)로 보고, 번호가 없으면 이름으로 봅니다.
--    이름만 있는데 같은 이름의 학생이 다른 멘토에게도 있으면 보여 주지 않습니다.
create or replace function public.bestian_is_my_mentee(p jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  with me as (select mentor_id from public.bestian_staff
               where email = public.bestian_my_email() and active and coalesce(mentor_id, '') <> ''),
  hit as (select s.data ->> 'mentorId' as mid from public.bestian_mc_docs s
           where s.col = 'students' and case when coalesce(p ->> 'sid', '') <> '' then s.id = p ->> 'sid'
             else btrim(s.data ->> 'name') = btrim(p ->> 'name') end)
  select exists (select 1 from me) and exists (select 1 from hit)
     and not exists (select 1 from hit where hit.mid is distinct from (select mentor_id from me))
$$;
revoke all on function public.bestian_is_my_mentee(jsonb) from public, anon;
grant execute on function public.bestian_is_my_mentee(jsonb) to authenticated;

drop policy if exists bestian_mc_docs_staff on public.bestian_mc_docs;
create policy bestian_mc_docs_staff on public.bestian_mc_docs for all to authenticated
  using ((select public.bestian_is_staff()) and (col not in ('counsel','requests','weekly')
          or (select public.bestian_is_admin()) or public.bestian_is_my_mentee(data)))
  with check ((select public.bestian_is_staff()) and (col not in ('counsel','requests','weekly')
          or (select public.bestian_is_admin()) or public.bestian_is_my_mentee(data)));

-- 3) 멘토가 배정을 직접 바꿔서 다른 멘티의 기록을 보는 길을 막습니다. 멘토 배정·멘토 명단은 원장·부원장만 바꿉니다.
create or replace function public.bestian_mc_docs_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.bestian_my_email() = '' or public.bestian_is_admin() then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' and (new.col <> old.col or new.id <> old.id) then raise exception 'ADMIN_ONLY' using errcode = '42501'; end if;
  if tg_op = 'DELETE' then
    if old.col = 'mentors' then raise exception 'ADMIN_ONLY' using errcode = '42501'; end if;
    return old;
  end if;
  if new.col = 'mentors' then raise exception 'ADMIN_ONLY' using errcode = '42501'; end if;
  if new.col = 'students' then
    if tg_op = 'UPDATE' then
      if coalesce(new.data ->> 'mentorId', '') <> coalesce(old.data ->> 'mentorId', '') then raise exception 'ADMIN_ONLY' using errcode = '42501'; end if;
    elsif coalesce(new.data ->> 'mentorId', '') <> ''
      and not exists (select 1 from public.bestian_mc_docs where col = 'students' and id = new.id) then
      raise exception 'ADMIN_ONLY' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists bestian_mc_docs_guard on public.bestian_mc_docs;
create trigger bestian_mc_docs_guard before insert or update or delete on public.bestian_mc_docs
  for each row execute function public.bestian_mc_docs_guard();

commit;
