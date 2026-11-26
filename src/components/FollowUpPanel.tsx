import React, { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import type { FollowUpStatus, LostReason, Quotation } from '../types';
import { errorMessage, useStore } from '../store/AppStore';
import { can } from '../auth/permissions';
import { FOLLOWUP_INTERVAL_DAYS, FOLLOWUP_LABEL, LOST_REASON_LABEL, lastFollowUpAt, needsFollowUp } from '../utils/analytics';
import { formatRupiah } from '../utils/quotationEngine';
import { RupiahInput } from './DiscountInput';
import { Badge, Button, Field, Input, Panel, Select, Textarea } from './ui';
import { accurateToast } from './AccuratePanel';

const TONE: Record<FollowUpStatus, 'gray' | 'amber' | 'green' | 'red' | 'blue'> = {
  WAITING: 'gray',
  NEGOTIATION: 'blue',
  WON: 'green',
  LOST: 'red',
  CANCELLED: 'gray',
};

export function OutcomeBadge({ q }: { q: Quotation }) {
  if (!q.outcome) return null;
  return <Badge tone={TONE[q.outcome]}>{FOLLOWUP_LABEL[q.outcome]}</Badge>;
}

/**
 * R13: what happened with the customer after the PDF went out. Sales posts an update at least
 * weekly until the quotation is won, lost or cancelled; the history feeds the success-rate report.
 */
export function FollowUpPanel({ q }: { q: Quotation }) {
  const { currentUser, addQuotationFollowUp, sendToAccurate, notify } = useStore();
  const canUpdate = can(currentUser, 'quotation:review') || (currentUser?.role === 'SALES' && q.salesId === currentUser.id);
  const [status, setStatus] = useState<FollowUpStatus>(q.outcome && q.outcome !== 'WAITING' ? q.outcome : 'NEGOTIATION');
  const [note, setNote] = useState('');
  const [poValue, setPoValue] = useState(0);
  const [lostReason, setLostReason] = useState<LostReason>('PRICE');
  const [poNumber, setPoNumber] = useState(q.po?.number ?? '');
  const [poDate, setPoDate] = useState(q.po?.date ?? new Date().toISOString().slice(0, 10));
  const [poError, setPoError] = useState('');
  /** Once in Accurate the PO is fixed; changing it is done in Accurate. */
  const poLocked = q.accurate?.status === 'SENT';
  const [saving, setSaving] = useState(false);
  const due = needsFollowUp(q);
  const last = lastFollowUpAt(q);
  const updates = [...(q.followUps ?? [])].reverse();

  const save = async () => {
    const won = status === 'WON';
    if (won && !poNumber.trim()) {
      setPoError('Isi nomor PO dari customer, contoh 123/PO/XI/2026.');
      return;
    }
    setPoError('');
    setSaving(true);
    try {
      await addQuotationFollowUp(q.id, {
        status,
        note,
        poValue: won ? poValue || undefined : undefined,
        lostReason: status === 'LOST' ? lostReason : undefined,
        poNumber: won ? poNumber.trim() : undefined,
        poDate: won ? poDate : undefined,
      });
      setNote('');
      setPoValue(0);
      if (!won || poLocked) {
        notify('Update penawaran disimpan.');
        return;
      }
      // Won with a PO: forward it to Accurate right away. A failure is kept on the quotation with a retry button.
      try {
        notify(`PO disimpan. ${accurateToast(await sendToAccurate(q.id))}`);
      } catch (e) {
        notify(`PO disimpan, tapi belum masuk Accurate: ${errorMessage(e)} Coba lagi dari panel Accurate Online.`, 'error');
      }
    } catch (e) {
      notify(errorMessage(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel title="Perkembangan penawaran" description={`Update minimal setiap ${FOLLOWUP_INTERVAL_DAYS} hari sampai menang, kalah, atau batal.`} actions={<OutcomeBadge q={q} />}>
      {due && (
        <p className="mb-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
          <CalendarClock className="mt-0.5 size-4 shrink-0" />
          Belum ada update sejak {last ? last.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : 'penawaran terbit'}.
        </p>
      )}

      {updates.length > 0 ? (
        <ol className="mb-4 space-y-2.5">
          {updates.map(f => (
            <li key={f.id} className="rounded-lg bg-canvas px-3 py-2 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-ink">{FOLLOWUP_LABEL[f.status]}</span>
                <span className="text-xs text-ink-3">
                  {f.by} · {f.at}
                </span>
              </div>
              {f.status === 'WON' && (f.poNumber || f.poValue) ? (
                <p className="mt-0.5 text-emerald-800">
                  {f.poNumber && <>No. PO {f.poNumber}</>}
                  {f.poNumber && f.poValue ? ' · ' : ''}
                  {f.poValue ? <span className="tabular-nums">Nilai PO {formatRupiah(f.poValue)}</span> : null}
                </p>
              ) : null}
              {f.status === 'LOST' && f.lostReason && <p className="mt-0.5 text-red-800">Alasan: {LOST_REASON_LABEL[f.lostReason]}</p>}
              {f.note && <p className="mt-0.5 leading-relaxed text-ink-2">{f.note}</p>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mb-4 text-[13px] text-ink-3">Belum ada update dari Sales.</p>
      )}

      {canUpdate && (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <Field label="Status terbaru">
            {p => (
              <Select {...p} value={status} onChange={e => setStatus(e.target.value as FollowUpStatus)}>
                {(Object.keys(FOLLOWUP_LABEL) as FollowUpStatus[]).map(s => (
                  <option key={s} value={s}>
                    {FOLLOWUP_LABEL[s]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {status === 'WON' && (
            <div className="flex flex-col gap-3">
              <Field label="Nomor PO customer" error={poError} hint={poLocked ? 'Sudah masuk Accurate. Ubah langsung di Accurate.' : undefined}>
                {p => (
                  <Input
                    {...p}
                    value={poNumber}
                    disabled={poLocked}
                    onChange={e => {
                      setPoNumber(e.target.value);
                      if (poError) setPoError('');
                    }}
                    placeholder="123/PO/XI/2026"
                  />
                )}
              </Field>
              <Field label="Tanggal PO">
                {p => <Input {...p} type="date" value={poDate} disabled={poLocked} onChange={e => setPoDate(e.target.value)} />}
              </Field>
            </div>
          )}
          {status === 'WON' && (
            <Field label="Nilai PO" optional hint="Kosongkan bila sama dengan nilai penawaran.">
              {() => <RupiahInput label="Nilai PO" value={poValue} onChange={setPoValue} className="h-10 w-full text-[14px]" />}
            </Field>
          )}
          {status === 'LOST' && (
            <Field label="Alasan kalah">
              {p => (
                <Select {...p} value={lostReason} onChange={e => setLostReason(e.target.value as LostReason)}>
                  {(Object.keys(LOST_REASON_LABEL) as LostReason[]).map(r => (
                    <option key={r} value={r}>
                      {LOST_REASON_LABEL[r]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          <Field label="Catatan" optional={status === 'WON' || status === 'LOST'}>
            {p => (
              <Textarea
                {...p}
                rows={2}
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder={
                  status === 'NEGOTIATION'
                    ? 'Contoh: Customer minta harga final untuk 15 unit, keputusan Jumat.'
                    : status === 'WON'
                      ? 'Contoh: PO No. 123/PO/XI/2026 diterima.'
                      : 'Perkembangan terbaru…'
                }
              />
            )}
          </Field>
          <Button onClick={save} loading={saving} className="self-end">
            {status === 'WON' && !poLocked ? 'Simpan & kirim ke Accurate' : 'Simpan update'}
          </Button>
        </div>
      )}
    </Panel>
  );
}
