-- Apply to an existing Vaibhavi database after upgrade.sql, if needed.
begin;
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  quote text not null check (char_length(btrim(quote)) between 1 and 600),
  created_at timestamptz not null default now()
);
alter table public.testimonials enable row level security;
revoke all on public.testimonials from public, anon, authenticated;
grant select on public.testimonials to anon, authenticated;
grant insert, update, delete on public.testimonials to authenticated;
drop policy if exists testimonials_read on public.testimonials;
create policy testimonials_read on public.testimonials for select to anon, authenticated using (true);
drop policy if exists testimonials_insert on public.testimonials;
create policy testimonials_insert on public.testimonials for insert to authenticated with check (public.is_owner());
drop policy if exists testimonials_update on public.testimonials;
create policy testimonials_update on public.testimonials for update to authenticated using (public.is_owner()) with check (public.is_owner());
drop policy if exists testimonials_delete on public.testimonials;
create policy testimonials_delete on public.testimonials for delete to authenticated using (public.is_owner());

-- Existing rentals retain their recorded deposits. New rentals always use zero.
create or replace function public.zero_new_rental_deposit()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.deposit := 0;
  return new;
end;
$$;
revoke all on function public.zero_new_rental_deposit() from public;
drop trigger if exists zero_new_rental_deposit on public.rentals;
create trigger zero_new_rental_deposit before insert on public.rentals
for each row execute function public.zero_new_rental_deposit();
update public.jewellery set deposit = 0 where deposit <> 0;
commit;
