-- 나가기 허락: 데스크 전용 Supabase 프로젝트(eftroiiexkpnladkiypu)의 SQL Editor에서 한 번 실행하세요.
-- 다시 실행해도 안전합니다. 기존 요청 기록은 지우거나 바꾸지 않습니다. bestian_desk_setup.sql 이 먼저 실행되어 있어야 합니다.
begin;
alter table public.bestian_desk_requests
  add column if not exists leave_at    timestamptz,   -- 허락한 시각
  add column if not exists leave_until timestamptz;   -- 돌아올 시각 (비어 있으면 시간 제한 없음)

alter table public.bestian_desk_requests drop constraint if exists bestian_desk_requests_kind_check;
alter table public.bestian_desk_requests add constraint bestian_desk_requests_kind_check
  check (kind in ('question','material','wake','call','message','leave'));

-- 한 학생이 동시에 두 번 요청하지 못하게 한다
create unique index if not exists bestian_desk_leave_active
  on public.bestian_desk_requests (student_id) where kind = 'leave' and status in ('new','doing');

-- 요청을 보내면서 스스로 허락한 것으로 넣지 못하게 한다
create or replace function public.bestian_leave_before_insert() returns trigger language plpgsql as $$
begin
  new.leave_at := null; new.leave_until := null;
  return new;
end $$;
drop trigger if exists bestian_leave_before_insert on public.bestian_desk_requests;
create trigger bestian_leave_before_insert before insert on public.bestian_desk_requests
  for each row execute function public.bestian_leave_before_insert();
commit;
