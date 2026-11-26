import React, { useState } from 'react';
import { AlertTriangle, RefreshCw, Send } from 'lucide-react';
import type { AccurateSync, Quotation } from '../types';
import { errorMessage, useStore } from '../store/AppStore';
import { can } from '../auth/permissions';
import { Badge, Button, Panel } from './ui';

const STATUS: Record<AccurateSync['status'], { label: string; tone: 'amber' | 'green' | 'red' }> = {
  PENDING: { label: 'Belum dikirim', tone: 'amber' },
  SENT: { label: 'Masuk Accurate', tone: 'green' },
  FAILED: { label: 'Gagal dikirim', tone: 'red' },
};

const dateText = (iso?: string) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : '–';

/** Toast text after a send attempt; shared with the follow-up form, which sends right after "Menang". */
export function accurateToast(r: { soNumber: string; customerCreated: boolean; warnings: string[] }) {
  return `Pesanan Penjualan ${r.soNumber} dibuat di Accurate${r.customerCreated ? ' (pelanggan baru ditambahkan)' : ''}.${r.warnings.length ? ' Ada catatan, cek panel Accurate.' : ''}`;
}

/** The customer's PO and its Pesanan Penjualan in Accurate Online. Shown once a quotation is won with a PO. */
export function AccuratePanel({ q }: { q: Quotation }) {
  const { currentUser, sendToAccurate, notify } = useStore();
  const [sending, setSending] = useState(false);
  if (!q.po) return null;

  const sync: AccurateSync = q.accurate ?? { status: 'PENDING' };
  const meta = STATUS[sync.status];
  const canSend = sync.status !== 'SENT' && (can(currentUser, 'quotation:review') || (currentUser?.role === 'SALES' && q.salesId === currentUser.id));

  const send = async () => {
    setSending(true);
    try {
      notify(accurateToast(await sendToAccurate(q.id)));
    } catch (e) {
      notify(`Gagal kirim ke Accurate: ${errorMessage(e)}`, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <Panel title="Accurate Online" description="PO customer diteruskan sebagai Pesanan Penjualan." actions={<Badge tone={meta.tone}>{meta.label}</Badge>}>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[13px]">
        <dt className="text-ink-2">No. PO</dt>
        <dd className="break-words font-medium text-ink">{q.po.number}</dd>
        <dt className="text-ink-2">Tanggal PO</dt>
        <dd className="text-ink">{dateText(q.po.date)}</dd>
        {sync.soNumber && (
          <>
            <dt className="text-ink-2">Pesanan Penjualan</dt>
            <dd className="font-mono text-[12.5px] font-semibold text-ink">{sync.soNumber}</dd>
          </>
        )}
        {sync.customerNo && (
          <>
            <dt className="text-ink-2">No. pelanggan</dt>
            <dd className="font-mono text-[12.5px] text-ink">{sync.customerNo}</dd>
          </>
        )}
        {sync.sentAt && (
          <>
            <dt className="text-ink-2">Dikirim</dt>
            <dd className="text-ink">{sync.sentAt}</dd>
          </>
        )}
      </dl>

      {sync.status === 'FAILED' && sync.error && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="min-w-0 break-words">{sync.error}</span>
        </p>
      )}
      {sync.warnings?.map(w => (
        <p key={w} className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="min-w-0">{w}</span>
        </p>
      ))}

      {canSend && (
        <div className="mt-4 flex justify-end border-t border-line pt-4">
          <Button
            variant="secondary"
            onClick={send}
            loading={sending}
            icon={sync.status === 'FAILED' ? <RefreshCw className="size-4" strokeWidth={1.75} /> : <Send className="size-4" strokeWidth={1.75} />}
          >
            {sync.status === 'FAILED' ? 'Kirim ulang ke Accurate' : 'Kirim ke Accurate'}
          </Button>
        </div>
      )}
    </Panel>
  );
}
