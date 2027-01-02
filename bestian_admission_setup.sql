-- "대학 찾기" 탭: 데스크 전용 Supabase 프로젝트의 SQL Editor에서 실행하세요. 다시 실행해도 안전하고 자료는 지우지 않습니다.
-- bestian_consult_setup.sql 다음에 실행합니다. 자료 본문(id = 'admission')은 공개 저장소에 두지 않고 따로 넣습니다.
-- 선생님은 bestian_private_pages 를 바로 읽고, 학생 센터는 아래 함수로 이 자료 한 줄만 받습니다. 상담기록부 본문은 나가지 않습니다.
-- 학생 센터는 네 자리 번호로만 확인하므로 이 함수는 가벼운 문턱일 뿐입니다. 개인정보는 이 자료에 넣지 마세요.
begin;

create or replace function public.bestian_admission(p_student text, p_name text) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if btrim(coalesce(p_student, '')) = '' or btrim(coalesce(p_name, '')) = '' then raise exception 'BAD_INPUT'; end if;
  return (select body from public.bestian_private_pages where id = 'admission');
end $$;

revoke all on function public.bestian_admission(text, text) from public;
grant execute on function public.bestian_admission(text, text) to anon, authenticated;

commit;
notify pgrst, 'reload schema';
