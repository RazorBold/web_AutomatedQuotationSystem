-- Agusta Quotation System — user codes may hold digits (ADM1, MAN2)
-- Run after 20261125000000_login_code.sql.
--
-- A code is a letter followed by letters or digits, 2–6 characters in all (FHM, LING, ADM1).

alter table public.profiles drop constraint if exists profiles_quote_code_check;
alter table public.profiles add constraint profiles_quote_code_check check (quote_code is null or quote_code ~ '^[A-Z][A-Z0-9]{1,5}$');

create or replace function public._quote_code(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select case when quote_code ~ '^[A-Z][A-Z0-9]{1,5}$' then quote_code end from public.profiles where id = p_user),
    (select case when upper(avatar) ~ '^[A-Z]{2,5}$' then upper(avatar) end from public.profiles where id = p_user),
    'AG')
$$;

create or replace function public.set_quote_code(p_user uuid, p_code text, p_last_no integer default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_code text := nullif(upper(trim(coalesce(p_code, ''))), '');
  v_owner text;
begin
  if public.app_role() is distinct from 'MANAGEMENT' then
    raise exception 'Hanya Management yang dapat mengatur kode user.' using errcode = '42501';
  end if;
  if v_code is not null and v_code !~ '^[A-Z][A-Z0-9]{1,5}$' then
    raise exception 'Kode user 2–6 karakter: huruf di depan, lalu huruf atau angka, mis. FHM atau ADM1.';
  end if;
  select name into v_owner from public.profiles where quote_code = v_code and id <> p_user;
  if v_owner is not null then
    raise exception 'Kode % sudah dipakai %.', v_code, v_owner;
  end if;
  update public.profiles set quote_code = v_code where id = p_user;
  if p_last_no is not null then
    if p_last_no < 0 or p_last_no > 9999 then
      raise exception 'Nomor surat terakhir harus 0–9999.';
    end if;
    insert into public.quotation_counters (code, year, last_no)
    values (public._quote_code(p_user), extract(year from (now() at time zone 'Asia/Jakarta'))::integer, p_last_no)
    on conflict (code, year) do update set last_no = excluded.last_no;
  end if;
end $$;
revoke execute on function public.set_quote_code(uuid, text, integer) from public, anon;
grant execute on function public.set_quote_code(uuid, text, integer) to authenticated;
