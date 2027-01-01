-- Only the owner-scoped compare-and-set operation may mutate a record.
-- Keep RLS for reads. The function runs as its owner, so scope BOTH branches
-- explicitly to auth.uid() and keep all object references schema qualified.
begin;
revoke insert, update, delete, truncate on public.academic_records from public, anon, authenticated;
-- Enforce the outer document contract on new writes, including direct RPC
-- clients. Preserve historic rows for review before validating the constraint.
alter table public.academic_records add constraint academic_payload_shape check (
  payload = 'null'::jsonb or coalesce(case record_key
    when 'simplify-weekly-programs' then jsonb_typeof(payload) = 'array'
    when 'simplify-selected-weekly-program' then
      jsonb_typeof(payload) = 'string' and length(payload #>> '{}') <= 512
    when 'simplify-schedule-generator-session' then
      payload->'version' in ('1'::jsonb, '2'::jsonb) and jsonb_typeof(payload->'courses') = 'array'
    when 'simplify-transcript-v1' then
      payload->'version' = '1'::jsonb and jsonb_typeof(payload->'courses') = 'array'
    when 'simplify-current-semester-v1' then
      payload->'version' = '1'::jsonb and jsonb_typeof(payload->'courses') = 'array'
    when 'simplify-curriculum-progress-v1' then
      payload->'version' in ('1'::jsonb, '2'::jsonb, '3'::jsonb) and jsonb_typeof(payload->'plans') = 'object'
    when 'simplify-saved-curriculum-v1' then
      payload->'version' = '1'::jsonb and jsonb_typeof(payload->'planId') = 'number'
      and jsonb_typeof(payload->'programCode') = 'string'
    else false
  end, false)
) not valid;

create or replace function public.save_academic_record(p_key text, p_payload jsonb, p_revision bigint)
returns setof public.academic_records
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then raise insufficient_privilege; end if;
  if p_revision = 0 then
    return query insert into public.academic_records (user_id, record_key, payload)
      values (actor, p_key, coalesce(p_payload, 'null'::jsonb))
      on conflict (user_id, record_key) do nothing returning *;
  elsif p_revision > 0 then
    return query update public.academic_records r
      set payload = coalesce(p_payload, 'null'::jsonb), revision = r.revision + 1, updated_at = now()
      where r.user_id = actor and r.record_key = p_key and r.revision = p_revision
      returning r.*;
  end if;
end;
$$;
revoke all on function public.save_academic_record(text, jsonb, bigint) from public, anon;
grant execute on function public.save_academic_record(text, jsonb, bigint) to authenticated;
commit;
