-- Agusta Quotation System — PO customer → Pesanan Penjualan di Accurate Online
-- Run after 20261126000000_code_digits.sql.
--
-- When Sales marks a quotation "Menang" they record the customer's PO (number + date). The server
-- (api/accurate-order.ts, service role) then creates the Pesanan Penjualan in Accurate and writes the
-- result back here. The old 5-argument add_quotation_followup stays for the app version still live.

alter table public.quotations add column if not exists po_number text;
alter table public.quotations add column if not exists po_date date;
alter table public.quotations add column if not exists accurate_status text
  check (accurate_status is null or accurate_status in ('PENDING', 'SENT', 'FAILED'));
alter table public.quotations add column if not exists accurate_customer_no text;
alter table public.quotations add column if not exists accurate_so_number text;
alter table public.quotations add column if not exists accurate_so_id bigint;
alter table public.quotations add column if not exists accurate_error text;
alter table public.quotations add column if not exists accurate_warnings text[];
alter table public.quotations add column if not exists accurate_sent_at timestamptz;

alter table public.quotation_followups add column if not exists po_number text;

-- Same rules as the 5-argument version, plus the PO number (required when won) and date.
create or replace function public.add_quotation_followup(
  p_id uuid, p_status text, p_note text, p_po_value bigint, p_lost_reason text, p_po_number text, p_po_date date
) returns void language plpgsql security definer set search_path = public as $$
declare
  q public.quotations;
  v_po text := nullif(trim(coalesce(p_po_number, '')), '');
begin
  select * into q from public.quotations where id = p_id for update;
  if not found then
    raise exception 'Penawaran tidak ditemukan.';
  end if;
  if not (public.is_reviewer() or (public.app_role() = 'SALES' and q.sales_id = auth.uid())) then
    raise exception 'Anda tidak memiliki akses untuk meng-update penawaran ini.' using errcode = '42501';
  end if;
  if q.status not in ('APPROVED', 'PDF_SENT') then
    raise exception 'Update hanya untuk penawaran yang sudah disetujui/terkirim.';
  end if;
  if p_status not in ('WAITING', 'NEGOTIATION', 'WON', 'LOST', 'CANCELLED') then
    raise exception 'Status update tidak valid.';
  end if;
  if p_status = 'WON' and v_po is null then
    raise exception 'Isi nomor PO dari customer.';
  end if;
  if p_status = 'WON' and q.accurate_status = 'SENT' and v_po is distinct from q.po_number then
    raise exception 'PO % sudah masuk ke Accurate sebagai %. Ubah langsung di Accurate.', q.po_number, q.accurate_so_number;
  end if;
  if p_status in ('LOST', 'CANCELLED') and length(trim(coalesce(p_note, ''))) < 5 and p_lost_reason is null then
    raise exception 'Tulis alasan kalah/batal.';
  end if;
  if p_status = 'LOST' and p_lost_reason is null then
    raise exception 'Pilih alasan kalah.';
  end if;
  if p_status in ('WAITING', 'NEGOTIATION') and length(trim(coalesce(p_note, ''))) < 5 then
    raise exception 'Tulis perkembangan terbaru minimal 5 karakter.';
  end if;

  insert into public.quotation_followups (quotation_id, status, note, po_value, lost_reason, po_number, created_by, created_by_name)
  values (p_id, p_status, trim(coalesce(p_note, '')),
          case when p_status = 'WON' then nullif(greatest(coalesce(p_po_value, 0), 0), 0) end,
          case when p_status = 'LOST' then p_lost_reason end,
          case when p_status = 'WON' then v_po end,
          auth.uid(), public.app_user_name());

  update public.quotations
     set outcome = p_status,
         last_followup_at = now(),
         updated_at = now(),
         po_number = case when p_status = 'WON' then v_po else po_number end,
         po_date = case when p_status = 'WON' then coalesce(p_po_date, current_date) else po_date end,
         accurate_status = case
           when p_status = 'WON' and coalesce(accurate_status, '') <> 'SENT' then 'PENDING'
           else accurate_status end,
         history = case when p_status = 'WON'
           then history || public._history_event('PO diterima', 'No. PO ' || v_po)
           else history end
   where id = p_id;
end $$;
revoke execute on function public.add_quotation_followup(uuid, text, text, bigint, text, text, date) from public, anon;
grant execute on function public.add_quotation_followup(uuid, text, text, bigint, text, text, date) to authenticated;

-- Written by the server after talking to Accurate (service role only).
create or replace function public.record_accurate_result(
  p_id uuid, p_by text, p_ok boolean, p_customer_no text, p_so_number text, p_so_id bigint, p_error text, p_warnings text[]
) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.quotations
     set accurate_status = case when p_ok then 'SENT' else 'FAILED' end,
         accurate_customer_no = coalesce(p_customer_no, accurate_customer_no),
         accurate_so_number = case when p_ok then p_so_number else accurate_so_number end,
         accurate_so_id = case when p_ok then p_so_id else accurate_so_id end,
         accurate_error = case when p_ok then null else p_error end,
         accurate_warnings = case when p_ok then p_warnings else accurate_warnings end,
         accurate_sent_at = case when p_ok then now() else accurate_sent_at end,
         updated_at = now(),
         history = history || jsonb_strip_nulls(jsonb_build_object(
           'at', now(), 'by', p_by,
           'label', case when p_ok then 'Pesanan Penjualan ' || p_so_number || ' dibuat di Accurate' else 'Gagal kirim ke Accurate' end,
           'note', case when p_ok then null else p_error end))
   where id = p_id;
end $$;
revoke execute on function public.record_accurate_result(uuid, text, boolean, text, text, bigint, text, text[]) from public, anon, authenticated;
grant execute on function public.record_accurate_result(uuid, text, boolean, text, text, bigint, text, text[]) to service_role;
