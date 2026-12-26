-- 전달(멘토·학생에게 보내기): 데스크 전용 Supabase 프로젝트(eftroiiexkpnladkiypu)의 SQL Editor에서 한 번 실행하세요.
-- 다시 실행해도 안전합니다. 새 표 두 개와 함수만 만들고, 기존 표와 기록은 바꾸지 않습니다.
-- bestian_mentor_setup.sql 이 먼저 실행되어 있어야 합니다.
begin;

-- 1) 전달 한 건 = 한 줄
create table if not exists public.bestian_relay (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  from_kind    text not null check (from_kind in ('staff','student')),
  from_name    text not null default '',
  from_email   text not null default '',
  student_key  text,          -- 보낸 학생의 학생 센터 번호
  student_id   text,          -- 보낸 학생의 멘토 센터 배정 명단 id (못 맞췄으면 비어 있음)
  to_kind      text not null check (to_kind in ('mentors','mentor','students','mentee','student')),
  to_id        text,          -- mentor·mentee: 멘토 id, student: 배정 명단 id
  to_key       text,          -- 답장: 학생 센터 번호로 바로 보낸다
  to_name      text not null default '',
  body         text not null check (char_length(btrim(body)) between 1 and 500),
  cancelled_at timestamptz,
  check (to_kind in ('mentors','students') or to_id is not null or (to_kind = 'student' and to_key is not null))
);
create index if not exists bestian_relay_created on public.bestian_relay (created_at desc);
create index if not exists bestian_relay_student on public.bestian_relay (student_key, created_at);

-- 2) 확인 기록 (reader: 선생님은 's:이메일', 학생은 'u:학생 센터 번호')
create table if not exists public.bestian_relay_reads (
  relay_id    bigint not null references public.bestian_relay (id) on delete cascade,
  reader      text not null,
  reader_name text not null default '',
  read_at     timestamptz not null default now(),
  primary key (relay_id, reader)
);

-- 보낸 사람 이름과 시각은 화면이 아니라 서버가 적는다
create or replace function public.bestian_relay_stamp() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.from_kind = 'staff' then
    new.created_at := now(); new.cancelled_at := null; new.student_key := null; new.student_id := null;
    new.from_email := public.bestian_my_email();
    new.from_name  := coalesce((select nullif(name, '') from public.bestian_staff where email = new.from_email), '선생님');
  end if;
  return new;
end $$;
drop trigger if exists bestian_relay_stamp on public.bestian_relay;
create trigger bestian_relay_stamp before insert on public.bestian_relay
  for each row execute function public.bestian_relay_stamp();

create or replace function public.bestian_relay_reads_stamp() returns trigger
language plpgsql set search_path = public as $$
begin
  new.read_at := now();
  if new.reader like 's:%' then
    new.reader_name := coalesce((select nullif(name, '') from public.bestian_staff where email = substr(new.reader, 3)), '선생님');
  end if;
  return new;
end $$;
drop trigger if exists bestian_relay_reads_stamp on public.bestian_relay_reads;
create trigger bestian_relay_reads_stamp before insert on public.bestian_relay_reads
  for each row execute function public.bestian_relay_reads_stamp();

-- 3) 권한: 표는 로그인한 선생님만. 학생은 아래 함수로 자기 것만.
alter table public.bestian_relay       enable row level security;
alter table public.bestian_relay_reads enable row level security;
revoke all on public.bestian_relay, public.bestian_relay_reads from anon, authenticated;
grant select, insert on public.bestian_relay to authenticated;
grant update (cancelled_at) on public.bestian_relay to authenticated;
grant select, insert on public.bestian_relay_reads to authenticated;

drop policy if exists bestian_relay_read on public.bestian_relay;
create policy bestian_relay_read on public.bestian_relay for select to authenticated using (public.bestian_is_staff());
drop policy if exists bestian_relay_send on public.bestian_relay;
create policy bestian_relay_send on public.bestian_relay for insert to authenticated
  with check (public.bestian_is_staff() and from_kind = 'staff');
drop policy if exists bestian_relay_cancel on public.bestian_relay;
create policy bestian_relay_cancel on public.bestian_relay for update to authenticated
  using (public.bestian_is_staff() and from_kind = 'staff' and (from_email = public.bestian_my_email() or public.bestian_is_admin()))
  with check (public.bestian_is_staff());
drop policy if exists bestian_relay_reads_read on public.bestian_relay_reads;
create policy bestian_relay_reads_read on public.bestian_relay_reads for select to authenticated using (public.bestian_is_staff());
drop policy if exists bestian_relay_reads_add on public.bestian_relay_reads;
create policy bestian_relay_reads_add on public.bestian_relay_reads for insert to authenticated
  with check (public.bestian_is_staff() and reader = 's:' || public.bestian_my_email());

-- 4) 학생 맞추기: 이름이 같고 학교가 어긋나지 않는 배정 명단이 딱 한 명일 때만 (bestian-relay.js 의 match 와 같은 규칙)
create or replace function public.bestian_relay_school(p text) returns text
language sql immutable as $$ select regexp_replace(coalesce(p, ''), '(고등학교|중학교|학년|고|중|[0-9]|\s|·)', '', 'g') $$;

create or replace function public.bestian_relay_match(p_name text, p_school text) returns text
language plpgsql stable set search_path = public as $$
declare v text[]; s text := public.bestian_relay_school(p_school);
begin
  if btrim(coalesce(p_name, '')) = '' then return null; end if;
  select array_agg(id) into v from public.bestian_mc_docs
    where col = 'students' and btrim(data ->> 'name') = btrim(p_name)
      and (s = '' or public.bestian_relay_school(data ->> 'school') in ('', s));
  if coalesce(array_length(v, 1), 0) = 1 then return v[1]; end if;
  if v is null or s = '' then return null; end if;
  select array_agg(id) into v from public.bestian_mc_docs
    where col = 'students' and id = any (v) and public.bestian_relay_school(data ->> 'school') = s;
  return case when coalesce(array_length(v, 1), 0) = 1 then v[1] end;
end $$;

-- 이 학생의 배정 명단 id, 담당 멘토 id·이름
create or replace function public.bestian_relay_who(p_name text, p_school text, out sid text, out mid text, out mname text)
language plpgsql stable set search_path = public as $$
begin
  sid := public.bestian_relay_match(p_name, p_school);
  select m.id, m.data ->> 'name' into mid, mname
    from public.bestian_mc_docs s join public.bestian_mc_docs m on m.col = 'mentors' and m.id = s.data ->> 'mentorId'
    where s.col = 'students' and s.id = sid;
end $$;

create or replace function public.bestian_relay_is_for(r public.bestian_relay, p_key text, p_sid text, p_mid text) returns boolean
language sql stable as $$
  select r.from_kind = 'staff' and r.cancelled_at is null and r.created_at > now() - interval '30 days' and coalesce(
    case r.to_kind when 'students' then true
      when 'mentee' then r.to_id = p_mid
      when 'student' then case when r.to_key is not null then r.to_key = p_key else r.to_id = p_sid end
      else false end, false)
$$;

-- 5) 학생 센터가 부르는 함수 세 개
create or replace function public.bestian_relay_inbox(p_student text, p_name text, p_school text) returns json
language plpgsql stable security definer set search_path = public as $$
declare w record;
begin
  if coalesce(p_student, '') = '' then raise exception 'BAD_INPUT'; end if;
  select * into w from public.bestian_relay_who(p_name, p_school);
  return json_build_object('mentor', w.mname,
    'items', coalesce((select json_agg(json_build_object('id', r.id, 'created_at', r.created_at, 'from_name', r.from_name, 'to_kind', r.to_kind, 'body', r.body,
        'read', exists (select 1 from public.bestian_relay_reads x where x.relay_id = r.id and x.reader = 'u:' || p_student)) order by r.id)
      from public.bestian_relay r where public.bestian_relay_is_for(r, p_student, w.sid, w.mid)), '[]'::json),
    'sent', coalesce((select json_agg(json_build_object('id', r.id, 'created_at', r.created_at, 'to_name', r.to_name, 'body', r.body,
        'read', exists (select 1 from public.bestian_relay_reads x where x.relay_id = r.id)) order by r.id)
      from public.bestian_relay r where r.from_kind = 'student' and r.student_key = p_student and r.created_at > now() - interval '30 days'), '[]'::json));
end $$;

create or replace function public.bestian_relay_ack(p_student text, p_name text, p_school text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare w record;
begin
  if coalesce(p_student, '') = '' then raise exception 'BAD_INPUT'; end if;
  select * into w from public.bestian_relay_who(p_name, p_school);
  insert into public.bestian_relay_reads (relay_id, reader, reader_name)
    select r.id, 'u:' || p_student, left(btrim(coalesce(p_name, '')), 20) from public.bestian_relay r
    where r.id = p_id and public.bestian_relay_is_for(r, p_student, w.sid, w.mid)
    on conflict do nothing;
end $$;

create or replace function public.bestian_relay_send(p_student text, p_name text, p_school text, p_body text) returns json
language plpgsql security definer set search_path = public as $$
declare w record; v_to text;
begin
  if coalesce(p_student, '') = '' or btrim(coalesce(p_name, '')) = '' or char_length(btrim(coalesce(p_body, ''))) not between 1 and 500 then
    raise exception 'BAD_INPUT';
  end if;
  if (select count(*) from public.bestian_relay where student_key = p_student and created_at > now() - interval '1 day') >= 20
     or (select count(*) from public.bestian_relay where from_kind = 'student' and created_at > now() - interval '1 day') >= 1000 then
    raise exception 'RELAY_LIMIT';
  end if;
  select * into w from public.bestian_relay_who(p_name, p_school);
  v_to := coalesce(w.mname, '멘토 전체');
  insert into public.bestian_relay (from_kind, from_name, student_key, student_id, to_kind, to_id, to_name, body)
    values ('student', left(btrim(p_name), 20), left(p_student, 80), w.sid, case when w.mid is null then 'mentors' else 'mentor' end, w.mid, v_to, btrim(p_body));
  return json_build_object('to_name', v_to);
end $$;

revoke all on function public.bestian_relay_match(text, text) from public, anon, authenticated;
revoke all on function public.bestian_relay_who(text, text) from public, anon, authenticated;
revoke all on function public.bestian_relay_is_for(public.bestian_relay, text, text, text) from public, anon, authenticated;
revoke all on function public.bestian_relay_inbox(text, text, text) from public;
revoke all on function public.bestian_relay_ack(text, text, text, bigint) from public;
revoke all on function public.bestian_relay_send(text, text, text, text) from public;
grant execute on function public.bestian_relay_inbox(text, text, text) to anon, authenticated;
grant execute on function public.bestian_relay_ack(text, text, text, bigint) to anon, authenticated;
grant execute on function public.bestian_relay_send(text, text, text, text) to anon, authenticated;

-- 6) 멘토 센터에 바로 뜨게
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['bestian_relay','bestian_relay_reads'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
commit;
