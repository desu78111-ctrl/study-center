-- 멘토 센터 "상담기록부" 탭: 데스크 전용 Supabase 프로젝트의 SQL Editor에서 실행하세요. 다시 실행해도 안전하고 기록은 지우지 않습니다.
-- bestian_mentee_privacy.sql 다음에 실행합니다. 화면 본문과 학생 성적은 공개 저장소에 두지 않고 따로 넣습니다.
-- 멘토는 담당 학생(계정 관리의 "담당 멘토" 연결)의 기록만, 원장·부원장은 전부 보고 씁니다.
begin;

-- 제한(restrictive) 규칙이라 다른 설정 파일을 다시 실행해도 이 제한은 남습니다.
-- 학생 번호(sid)가 꼭 있어야 하고, 이름만 같은 기록은 멘토에게 보이지 않습니다.
drop policy if exists bestian_mc_docs_consult on public.bestian_mc_docs;
create policy bestian_mc_docs_consult on public.bestian_mc_docs as restrictive for all to authenticated
  using (col not in ('consult','consultmock') or (select public.bestian_is_admin())
         or (coalesce(data ->> 'sid', '') <> '' and public.bestian_is_my_mentee(data)))
  with check (col not in ('consult','consultmock') or (select public.bestian_is_admin())
         or (coalesce(data ->> 'sid', '') <> '' and public.bestian_is_my_mentee(data)));

-- 상담기록부 화면 본문. 승인된 선생님만 읽고, 화면에서는 아무도 바꿀 수 없습니다(SQL Editor에서만).
create table if not exists public.bestian_private_pages (
  id text primary key, body text not null, updated_at timestamptz not null default now());
alter table public.bestian_private_pages enable row level security;
revoke all on public.bestian_private_pages from anon, authenticated;
grant select on public.bestian_private_pages to authenticated;
drop policy if exists bestian_private_pages_read on public.bestian_private_pages;
create policy bestian_private_pages_read on public.bestian_private_pages for select to authenticated
  using ((select public.bestian_is_staff()));

commit;
