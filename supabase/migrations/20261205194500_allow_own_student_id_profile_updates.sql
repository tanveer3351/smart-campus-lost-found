begin;

grant update (student_id) on table public.profiles to authenticated;

commit;
