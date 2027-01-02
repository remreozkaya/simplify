#!/usr/bin/env bash
# Run in a disposable runner. No external DB connection or production inputs.
set -euo pipefail
umask 077
if ! command -v initdb >/dev/null; then
  export PATH="$(pg_config --bindir):$PATH"
fi
root="$(mktemp -d /tmp/simplify-pg.XXXXXXXX)"
export PGHOST="$root" PGUSER=fixture_admin PGDATABASE=postgres PGPORT=5432
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD
trap 'pg_ctl -D "$root/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf -- "$root"' EXIT
initdb -D "$root/data" -U "$PGUSER" --auth-host=reject --auth-local=trust --encoding=UTF8 --locale=C >/dev/null
pg_ctl -D "$root/data" -l "$root/server.log" -o "-k $root -c listen_addresses='' -c max_connections=12" -w start
createdb fixture
createdb restored
psql -Xq -v ON_ERROR_STOP=1 fixture <<'SQL'
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to authenticated, anon;
insert into auth.users values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222');
SQL
for file in supabase/migrations/*.sql; do
  psql -Xq -v ON_ERROR_STOP=1 fixture -f "$file"
done
psql -Xq -v ON_ERROR_STOP=1 fixture <<'SQL'
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
select revision from public.save_academic_record('simplify-selected-weekly-program', '"first"', 0);
set request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select revision from public.save_academic_record('simplify-selected-weekly-program', '"second"', 0);
SQL
pg_dump -Fc -f "$root/fixture.dump" fixture
pg_restore --exit-on-error --single-transaction -d restored "$root/fixture.dump"
snapshot() {
  psql -XAtq -v ON_ERROR_STOP=1 "$1" -c 'select * from public.academic_records order by user_id, record_key'
}
snapshot fixture > "$root/source"
snapshot restored > "$root/target"
test "$(wc -l < "$root/source")" -eq 2
cmp "$root/source" "$root/target"
psql -Xq -v ON_ERROR_STOP=1 restored <<'SQL'
alter table public.academic_records validate constraint academic_payload_shape;
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
do $$
begin
  if (select count(*) from public.academic_records) <> 1
     or (select payload from public.academic_records) is distinct from '"second"'::jsonb
     or has_table_privilege('authenticated','public.academic_records','INSERT, UPDATE, DELETE, TRUNCATE')
     or has_table_privilege('anon','public.academic_records','SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
     or has_function_privilege('anon','public.save_academic_record(text,jsonb,bigint)','EXECUTE')
  then raise exception 'Restored access policy mismatch'; end if;
end $$;
SQL
compete() {
  psql -XAtq -v ON_ERROR_STOP=1 restored <<'SQL'
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
select revision from public.save_academic_record('simplify-selected-weekly-program', '"updated"', 1);
SQL
}
compete > "$root/a" & first=$!
compete > "$root/b" & second=$!
wait "$first"
wait "$second"
test "$(cat "$root/a" "$root/b")" = 2
psql -Xq -v ON_ERROR_STOP=1 restored <<'SQL'
delete from auth.users where id = '11111111-1111-4111-8111-111111111111';
do $$
begin
  if (select count(*) from public.academic_records) <> 1
     or not exists (select 1 from public.academic_records
                    where user_id = '22222222-2222-4222-8222-222222222222'
                      and payload = '"second"'::jsonb and revision = 1)
  then raise exception 'Account deletion did not preserve the other account'; end if;
end $$;
SQL
echo "PASS PostgreSQL dump, restore, record comparison, owner isolation, competing writes and deletion"
