begin;

create or replace function public.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, student_id, faculty, phone)
  values (
    new.id,
    case
      when jsonb_typeof(new.raw_user_meta_data -> 'full_name') = 'string'
        then nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '')
      else null
    end,
    case
      when jsonb_typeof(new.raw_user_meta_data -> 'student_id') = 'string'
        then nullif(btrim(new.raw_user_meta_data ->> 'student_id'), '')
      else null
    end,
    case
      when jsonb_typeof(new.raw_user_meta_data -> 'faculty') = 'string'
        then nullif(btrim(new.raw_user_meta_data ->> 'faculty'), '')
      else null
    end,
    case
      when jsonb_typeof(new.raw_user_meta_data -> 'phone') = 'string'
        then nullif(btrim(new.raw_user_meta_data ->> 'phone'), '')
      else null
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.create_profile_for_auth_user()
  from public, anon, authenticated;

insert into public.profiles (id, full_name, student_id, faculty, phone)
select
  u.id,
  case
    when jsonb_typeof(u.raw_user_meta_data -> 'full_name') = 'string'
      then nullif(btrim(u.raw_user_meta_data ->> 'full_name'), '')
    else null
  end,
  case
    when jsonb_typeof(u.raw_user_meta_data -> 'student_id') = 'string'
      then nullif(btrim(u.raw_user_meta_data ->> 'student_id'), '')
    else null
  end,
  case
    when jsonb_typeof(u.raw_user_meta_data -> 'faculty') = 'string'
      then nullif(btrim(u.raw_user_meta_data ->> 'faculty'), '')
    else null
  end,
  case
    when jsonb_typeof(u.raw_user_meta_data -> 'phone') = 'string'
      then nullif(btrim(u.raw_user_meta_data ->> 'phone'), '')
    else null
  end
from auth.users as u
where not exists (
  select 1
  from public.profiles as p
  where p.id = u.id
)
on conflict (id) do nothing;

commit;
