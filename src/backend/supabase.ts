/**
 * Supabase backend. Reads go straight to Postgres (RLS decides what each role sees — Sales never
 * receives cost columns). Writes go through the SECURITY DEFINER RPCs in
 * supabase/migrations/*_init.sql. Secret-holding work (WhatsApp, user admin) goes to /api/*.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AppNotification,
  AppSettings,
  CustomProductRequest,
  CustomerInfo,
  Escalation,
  LetterSettings,
  PriceChange,
  Product,
  Quotation,
  QuotationEvent,
  QuotationItemData,
  UserProfile,
} from '../types';
import type { CustomerCategory, DiscountRule } from '../utils/quotationEngine';
import type { WhatsAppSendResult } from '../utils/whatsapp';
import type { AccurateOrderResult } from '../utils/accurate';
import type { Backend, QuotationAdjustments, Result } from './types';
import { agustaApi } from './agustaApi';
import { DEFAULT_SETTINGS, quotationFileName, storageFileName } from '../utils/letter';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const TZ = 'Asia/Jakarta';

function fmt(value: string | null | undefined, withTime = true): string {
  if (!value) return '';
  // Plain dates ("2026-11-09") are calendar days in Jakarta, not UTC midnight.
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00+07:00` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('id-ID', {
    timeZone: TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

/** PostgREST returns a 1:1 embed as an object, but older versions return an array. */
const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);
const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

function mapProfile(r: Row): UserProfile {
  return {
    id: r.id,
    name: r.name,
    role: r.role,
    title: r.title ?? '',
    avatar: r.avatar ?? '',
    phone: r.phone ?? '',
    email: r.email,
    status: r.status,
    quoteCode: r.quote_code ?? undefined,
    createdAt: fmt(r.created_at, false),
    lastLoginAt: r.last_login_at ? fmt(r.last_login_at) : undefined,
  };
}

function mapProduct(r: Row): Product {
  return {
    id: r.id,
    name: r.name,
    sku: r.sku,
    category: r.category,
    brand: r.brand ?? '',
    basePrice: n(r.base_price),
    cogs: n(one(r.product_costs as Row | Row[])?.cogs),
    image: r.image ?? '',
    stock: n(r.stock),
    unit: r.unit ?? 'Unit',
    weightKg: r.weight_kg ?? undefined,
    dimensions: r.dimensions ?? undefined,
    specs: r.specs ?? '',
    description: r.description ?? '',
    isCustom: !!r.is_custom,
    isBestSeller: !!r.is_best_seller,
    eKatalogLkpp: !!r.e_katalog_lkpp,
    keywords: r.keywords ?? [],
    sourceId: r.source_id ?? undefined,
    sourceUrl: r.source_url ?? undefined,
  };
}

function mapItem(r: Row): QuotationItemData {
  return {
    id: r.id,
    productId: r.product_id,
    productName: r.product_name,
    sku: r.sku,
    category: r.category,
    image: r.image ?? '',
    qty: n(r.qty),
    unit: r.unit,
    cogs: n(one(r.quotation_item_costs as Row | Row[])?.cogs),
    basePrice: n(r.base_price),
    sellingPrice: n(r.selling_price),
    discountPercent: n(r.discount_percent),
    subtotal: n(r.subtotal),
    notes: r.notes ?? undefined,
    specs: r.specs ?? undefined,
  };
}

/** app_settings rows → settings, falling back to the defaults for anything missing. */
function mapSettings(rows: Row[]): AppSettings {
  const by = Object.fromEntries(rows.map(r => [r.key, r.value]));
  return {
    company: { ...DEFAULT_SETTINGS.company, ...(by.company ?? {}) },
    banks: Array.isArray(by.banks) && by.banks.length ? by.banks : DEFAULT_SETTINGS.banks,
    templates: { ...DEFAULT_SETTINGS.templates, ...(by.letter_templates ?? {}) },
  };
}

function mapQuotation(r: Row): Quotation {
  const costs = one(r.quotation_costs as Row | Row[]);
  const items = ((r.quotation_items ?? []) as Row[]).sort((a, b) => a.position - b.position).map(mapItem);
  return {
    id: r.id,
    quotationNumber: r.quotation_number,
    date: fmt(r.issued_on, false),
    validUntil: fmt(r.valid_until, false),
    status: r.status,
    customer: r.customer as CustomerInfo,
    salesId: r.sales_id,
    salesName: r.sales_name,
    salesPhone: r.sales_phone ?? '',
    items,
    subtotal: n(r.subtotal),
    taxRatePercent: n(r.tax_rate_percent),
    taxAmount: n(r.tax_amount),
    grandTotal: n(r.grand_total),
    totalCogs: n(costs?.total_cogs),
    grossProfit: n(costs?.gross_profit),
    grossMarginPercent: n(costs?.gross_margin_percent),
    salesNotes: r.sales_notes ?? '',
    supportNotes: r.support_notes ?? undefined,
    reviewedBy: r.reviewed_by ?? undefined,
    reviewedAt: r.reviewed_at ? fmt(r.reviewed_at) : undefined,
    rejectionReason: r.rejection_reason ?? undefined,
    pdfGeneratedAt: r.pdf_generated_at ? fmt(r.pdf_generated_at) : undefined,
    pdfPath: r.pdf_path ?? undefined,
    extraDiscount: n(r.extra_discount),
    showTax: r.show_tax ?? true,
    showDiscount: r.show_discount ?? true,
    taxMode: r.tax_mode ?? undefined,
    discountMode: r.discount_mode ?? undefined,
    terms: Array.isArray(r.letter_terms) ? r.letter_terms : undefined,
    paymentTerms: Array.isArray(r.payment_terms) ? r.payment_terms.map((p: Row) => ({ label: String(p.label), percent: Number(p.percent) })) : undefined,
    issuedOn: r.issued_on ?? undefined,
    bankAccount: r.bank_account ?? undefined,
    charges: ((r.quotation_charges ?? []) as Row[])
      .sort((a, b) => a.position - b.position)
      .map(c => ({ id: c.id, kind: c.kind, label: c.label, amount: n(c.amount), description: c.description || undefined })),
    escalation: mapEscalation(r.escalation),
    revisionOf: r.revision_of ?? undefined,
    revisionNo: r.revision_no ?? 0,
    revisedTo: r.revised_to ?? undefined,
    outcome: r.outcome ?? undefined,
    po: r.po_number ? { number: r.po_number, date: r.po_date ?? undefined } : undefined,
    accurate: r.accurate_status
      ? {
          status: r.accurate_status,
          customerNo: r.accurate_customer_no ?? undefined,
          soNumber: r.accurate_so_number ?? undefined,
          error: r.accurate_error ?? undefined,
          warnings: Array.isArray(r.accurate_warnings) && r.accurate_warnings.length ? r.accurate_warnings : undefined,
          sentAt: r.accurate_sent_at ? fmt(r.accurate_sent_at) : undefined,
        }
      : undefined,
    followUps: ((r.quotation_followups ?? []) as Row[])
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .map(f => ({
        id: f.id,
        status: f.status,
        note: f.note ?? '',
        poValue: f.po_value != null ? n(f.po_value) : undefined,
        poNumber: f.po_number ?? undefined,
        lostReason: f.lost_reason ?? undefined,
        by: f.created_by_name,
        at: fmt(f.created_at),
        atIso: f.created_at,
      })),
    createdAtIso: r.created_at ?? undefined,
    reviewedAtIso: r.reviewed_at ?? undefined,
    whatsAppStatus: r.whatsapp_status ?? undefined,
    history: ((r.history ?? []) as Row[]).map(
      (h): QuotationEvent => ({ at: fmt(h.at), atIso: h.at, by: h.by, label: h.label, note: h.note ?? undefined })
    ),
  };
}

function mapRequest(r: Row): CustomProductRequest {
  const costs = one(r.custom_request_costs as Row | Row[]);
  return {
    id: r.id,
    salesId: r.sales_id,
    salesName: r.sales_name,
    productName: r.product_name,
    category: r.category,
    estimatedQty: n(r.estimated_qty),
    targetPricePerUnit: n(r.target_price_per_unit),
    budgetTotal: r.budget_total != null ? n(r.budget_total) : undefined,
    escalation: mapEscalation(r.escalation),
    specs: r.specs ?? '',
    referenceUrlOrNotes: r.reference_url_or_notes ?? '',
    submittedAt: fmt(r.submitted_at),
    status: r.status,
    assignedCogs: costs?.assigned_cogs != null ? n(costs.assigned_cogs) : undefined,
    supplier: costs?.supplier_name
      ? { name: costs.supplier_name, url: costs.supplier_url ?? undefined, price: n(costs.supplier_price) }
      : undefined,
    assignedSellingPrice: r.assigned_selling_price ?? undefined,
    supportNotes: r.support_notes ?? undefined,
    productId: r.product_id ?? undefined,
    imageUrl: r.image_url ?? undefined,
    sourceUrl: r.source_url ?? undefined,
  };
}

function mapNotification(r: Row): AppNotification {
  return {
    id: r.id,
    userId: r.user_id,
    type: r.type,
    title: r.title,
    body: r.body ?? '',
    quotationId: r.quotation_id ?? undefined,
    requestId: r.request_id ?? undefined,
    createdAt: fmt(r.created_at),
    createdAtIso: r.created_at,
    read: Boolean(r.read_at),
  };
}

function mapEscalation(e: Row | null | undefined): Escalation | undefined {
  if (!e || !e.at) return undefined;
  return {
    note: e.note ?? '',
    by: e.by ?? '',
    byId: e.byId ?? undefined,
    at: fmt(e.at),
    decision: e.decision ?? undefined,
    decisionNote: e.decisionNote ?? undefined,
    decidedBy: e.decidedBy ?? undefined,
    decidedAt: e.decidedAt ? fmt(e.decidedAt) : undefined,
  };
}

function mapRule(r: Row): DiscountRule {
  return {
    minQty: n(r.min_qty),
    maxQty: r.max_qty ?? undefined,
    brand: r.brand ?? undefined,
    suggestedDiscount: n(r.suggested_discount),
    maxAllowedDiscount: n(r.max_allowed_discount),
    minMarginPercent: n(r.min_margin_percent),
  };
}

/** Postgres/PostgREST errors carry our Indonesian `raise exception` text in `message`. */
function check<T extends { error: { message: string } | null }>(res: T): T {
  if (res.error) throw new Error(res.error.message);
  return res;
}

/**
 * Every row of a query. PostgREST returns at most 1000 rows per request (Supabase default), and the
 * catalog alone is over 2000 products, so read it in pages. The query must have a stable order.
 */
const PAGE_ROWS = 1000;
async function allRows(page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>) {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE_ROWS) {
    const res = await page(from, from + PAGE_ROWS - 1);
    if (res.error) return { data: null, error: res.error };
    rows.push(...(res.data ?? []));
    if ((res.data ?? []).length < PAGE_ROWS) return { data: rows, error: null };
  }
}

const pricingPayload = (items: QuotationItemData[]) =>
  items.map(i => ({ id: i.id, cogs: i.cogs, sellingPrice: i.sellingPrice, discountPercent: i.discountPercent }));

export function createSupabaseBackend(sb: SupabaseClient): Backend {
  async function token(): Promise<string> {
    const { data } = await sb.auth.getSession();
    const t = data.session?.access_token;
    if (!t) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    return t;
  }

  async function setLetter(id: string, l: LetterSettings) {
    check(
      await sb.rpc('set_quotation_letter', {
        p_id: id,
        p_tax_mode: l.taxMode,
        p_discount_mode: l.discountMode,
        p_terms: l.terms,
        p_payment_terms: l.paymentTerms,
      })
    );
    if (l.bank !== undefined) check(await sb.rpc('set_quotation_bank', { p_id: id, p_bank: l.bank ? { id: l.bank.id, bank: l.bank.bank, holder: l.bank.holder, account: l.bank.account } : null }));
  }

  async function applyAdjustments(id: string, a: QuotationAdjustments | undefined) {
    if (!a) return;
    if (a.charges) check(await sb.rpc('set_quotation_charges', { p_id: id, p_charges: a.charges }));
    check(
      await sb.rpc('set_quotation_adjustments', {
        p_id: id,
        p_extra_discount: a.extraDiscount ?? null,
        // The letter format supersedes the old toggles.
        p_show_tax: a.letter ? null : a.showTax ?? null,
        p_show_discount: a.letter ? null : a.showDiscount ?? null,
      })
    );
    if (a.letter) await setLetter(id, a.letter);
  }

  async function api<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string } & T;
    if (!res.ok) throw new Error(json.error || `Server mengembalikan status ${res.status}.`);
    return json;
  }

  return {
    mode: 'supabase',

    async restoreSession() {
      const { data } = await sb.auth.getSession();
      return data.session?.user.id ?? null;
    },

    onSessionChange(cb) {
      const { data } = sb.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' || event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') cb(session?.user.id ?? null);
      });
      return () => data.subscription.unsubscribe();
    },

    async login(identifier, password) {
      // Kode user (ISM, RZK, …) or, as a fallback, the email address.
      let email = identifier.trim();
      if (!email.includes('@')) {
        const { data: found, error: lookupError } = await sb.rpc('login_email', { p_code: email });
        if (lookupError) return { ok: false, error: 'Tidak bisa masuk. Coba lagi beberapa saat.' };
        if (!found) return { ok: false, error: 'Kode user atau kata sandi tidak cocok. Periksa kembali, lalu coba lagi.' };
        email = found as string;
      }
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        const msg = error?.message ?? '';
        if (/invalid login credentials/i.test(msg)) return { ok: false, error: 'Kode user atau kata sandi tidak cocok. Periksa kembali, lalu coba lagi.' };
        if (/banned/i.test(msg)) return { ok: false, error: 'Akun ini sedang dinonaktifkan. Hubungi Management untuk mengaktifkannya.' };
        return { ok: false, error: msg || 'Tidak bisa masuk. Coba lagi beberapa saat.' };
      }
      const { data: profile } = await sb.from('profiles').select('status').eq('id', data.user.id).maybeSingle();
      if (!profile || profile.status !== 'ACTIVE') {
        await sb.auth.signOut();
        return {
          ok: false,
          error: profile ? 'Akun ini sedang dinonaktifkan. Hubungi Management untuk mengaktifkannya.' : 'Akun belum terdaftar di portal. Hubungi Management.',
        };
      }
      await sb.rpc('touch_last_login');
      return { ok: true, userId: data.user.id };
    },

    async logout() {
      await sb.auth.signOut();
    },

    ...agustaApi(async () => (await sb.auth.getSession()).data.session?.access_token ?? null),

    async setCustomRequestSupplier(_actor, id, supplier) {
      check(
        await sb.rpc('set_custom_request_supplier', {
          p_id: id,
          p_name: supplier?.name ?? null,
          p_url: supplier?.url ?? null,
          p_price: supplier?.price ?? null,
        })
      );
    },

    async saveSetting(_actor, key, value) {
      check(await sb.rpc('set_app_setting', { p_key: key === 'templates' ? 'letter_templates' : key, p_value: value }));
    },
    async saveSupplierSites(_actor, sites) {
      check(await sb.rpc('replace_supplier_sites', { p_sites: sites.map(s => ({ name: s.name, domain: s.domain })) }));
    },

    async applyPriceList(_actor, reference, changes) {
      const { data } = check(await sb.rpc('apply_price_list', { p_reference: reference, p_changes: changes }));
      return Number(data ?? 0);
    },

    async importAgustaProducts(_actor, items) {
      const { data } = check(await sb.rpc('import_agusta_products', { p_items: items }));
      return data as { inserted: number; updated: number };
    },

    async importAirtableProducts(_actor, items) {
      const { data } = check(await sb.rpc('import_airtable_products', { p_items: items }));
      return data as { inserted: number; updated: number };
    },
    async markNotificationsRead(_actor, ids) {
      check(await sb.rpc('mark_notifications_read', { p_ids: ids ?? null }));
    },

    async load(userId) {
      const [users, products, quotations, requests, rules, notifications, sites, history, appSettings] = await Promise.all([
        sb.from('profiles').select('*').order('created_at'),
        allRows((from, to) => sb.from('products').select('*, product_costs(cogs)').order('created_at').order('id').range(from, to)),
        allRows((from, to) =>
          sb
            .from('quotations')
            .select('*, quotation_costs(*), quotation_items(*, quotation_item_costs(cogs)), quotation_charges(*), quotation_followups(*)')
            .order('created_at', { ascending: false })
            .order('id')
            .range(from, to)
        ),
        sb.from('custom_requests').select('*, custom_request_costs(assigned_cogs, supplier_name, supplier_url, supplier_price)').order('submitted_at', { ascending: false }),
        sb.from('discount_rules').select('*').order('position'),
        sb.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(50),
        // RLS returns no rows to Sales for these two.
        sb.from('supplier_sites').select('*').order('position'),
        sb.from('product_price_history').select('*, products(name, sku)').order('created_at', { ascending: false }).limit(200),
        sb.from('app_settings').select('key, value'),
      ]);
      [users, products, quotations, requests, rules, notifications, sites, history].forEach(check);
      return {
        users: (users.data ?? []).map(mapProfile),
        products: (products.data ?? []).map(mapProduct),
        quotations: (quotations.data ?? []).map(mapQuotation),
        customRequests: (requests.data ?? []).map(mapRequest),
        discountRules: (rules.data ?? []).map(mapRule),
        notifications: (notifications.data ?? []).map(mapNotification),
        supplierSites: (sites.data ?? []).map((r: Row) => ({ id: r.id, name: r.name, domain: r.domain })),
        settings: mapSettings(appSettings.error ? [] : appSettings.data ?? []),
        priceHistory: (history.data ?? []).map(
          (r: Row): PriceChange => ({
            id: r.id,
            productId: r.product_id,
            productName: r.products?.name ?? r.product_id,
            sku: r.products?.sku ?? '',
            oldCogs: r.old_cogs != null ? n(r.old_cogs) : undefined,
            newCogs: n(r.new_cogs),
            source: r.source,
            reference: r.reference ?? undefined,
            by: r.changed_by_name,
            at: fmt(r.created_at),
            atIso: r.created_at,
          })
        ),
      };
    },

    subscribe(onChange) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const bump = () => {
        clearTimeout(timer);
        timer = setTimeout(onChange, 300);
      };
      const channel = sb
        .channel('agusta-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'quotations' }, bump)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'custom_requests' }, bump)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, bump)
        .subscribe();
      return () => {
        clearTimeout(timer);
        void sb.removeChannel(channel);
      };
    },

    async createQuotation(_actor, input, existingId) {
      const { data } = check(
        await sb.rpc('submit_quotation', {
          p_customer: input.customer,
          p_items: input.items.map(i => ({ productId: i.productId, qty: i.qty, discountPercent: i.discountPercent, notes: i.notes ?? '' })),
          p_sales_notes: input.salesNotes,
          p_existing_id: existingId ?? null,
        })
      );
      if (input.extraDiscount !== undefined) {
        check(await sb.rpc('set_quotation_adjustments', { p_id: data as string, p_extra_discount: input.extraDiscount }));
      }
      if (input.charges) check(await sb.rpc('set_quotation_charges', { p_id: data as string, p_charges: input.charges }));
      if (input.letter) await setLetter(data as string, input.letter);
      return data as string;
    },

    async saveQuotationPricing(_actor, id, items, supportNotes, adjustments) {
      await applyAdjustments(id, adjustments);
      check(await sb.rpc('save_quotation_pricing', { p_id: id, p_items: pricingPayload(items), p_support_notes: supportNotes ?? null }));
    },

    async approveQuotation(_actor, id, items, supportNotes, adjustments) {
      await applyAdjustments(id, adjustments);
      check(await sb.rpc('approve_quotation', { p_id: id, p_items: pricingPayload(items), p_support_notes: supportNotes ?? null }));
    },

    async rejectQuotation(_actor, id, reason) {
      check(await sb.rpc('reject_quotation', { p_id: id, p_reason: reason }));
    },

    async attachQuotationPdf(_actor, q, pdf) {
      const path = `${q.id}/${storageFileName(quotationFileName({ quotationNumber: q.quotationNumber, customerName: q.customer.companyName, revisionNo: q.revisionNo }))}`;
      check(await sb.storage.from('quotations').upload(path, pdf, { contentType: 'application/pdf', upsert: true }));
      check(await sb.rpc('set_quotation_pdf', { p_id: q.id, p_path: path }));
    },

    async sendWhatsApp(_actor, id) {
      return api<WhatsAppSendResult>('/api/whatsapp', { quotationId: id });
    },

    async submitCustomRequest(_actor, req) {
      check(
        await sb.rpc('submit_custom_request', {
          p_product_name: req.productName,
          p_category: req.category,
          p_estimated_qty: req.estimatedQty,
          p_target_price: req.targetPricePerUnit,
          p_specs: req.specs,
          p_reference: req.referenceUrlOrNotes,
          p_image_url: req.imageUrl ?? null,
          p_source_url: req.sourceUrl ?? null,
          p_budget_total: req.budgetTotal ?? null,
        })
      );
    },

    async priceCustomRequest(_actor, id, patch) {
      check(
        await sb.rpc('price_custom_request', {
          p_id: id,
          p_cogs: patch.assignedCogs ?? 0,
          p_selling_price: patch.assignedSellingPrice ?? 0,
          p_support_notes: patch.supportNotes ?? '',
          p_status: patch.status,
        })
      );
    },

    async escalateQuotation(_actor, id, note, items, supportNotes, adjustments) {
      await applyAdjustments(id, adjustments);
      check(await sb.rpc('escalate_quotation', { p_id: id, p_note: note, p_items: pricingPayload(items), p_support_notes: supportNotes ?? null }));
    },

    async decideQuotationEscalation(_actor, id, decision, note, items, adjustments) {
      await applyAdjustments(id, adjustments);
      check(await sb.rpc('decide_quotation_escalation', { p_id: id, p_decision: decision, p_note: note, p_items: pricingPayload(items) }));
    },

    async escalateCustomRequest(_actor, id, note, cogs, sellingPrice) {
      check(await sb.rpc('escalate_custom_request', { p_id: id, p_note: note, p_cogs: cogs || null, p_selling_price: sellingPrice || null }));
    },

    async decideCustomRequestEscalation(_actor, id, decision, note, cogs, sellingPrice) {
      check(
        await sb.rpc('decide_custom_request_escalation', {
          p_id: id,
          p_decision: decision,
          p_note: note,
          p_cogs: cogs || null,
          p_selling_price: sellingPrice || null,
        })
      );
    },

    async addQuotationFollowUp(_actor, id, input) {
      check(
        await sb.rpc('add_quotation_followup', {
          p_id: id,
          p_status: input.status,
          p_note: input.note,
          p_po_value: input.poValue ?? null,
          p_lost_reason: input.lostReason ?? null,
          p_po_number: input.poNumber ?? null,
          p_po_date: input.poDate || null,
        })
      );
    },

    async sendToAccurate(_actor, id) {
      return api<AccurateOrderResult>('/api/accurate-order', { quotationId: id });
    },

    async createQuotationRevision(_actor, id) {
      const { data } = check(await sb.rpc('create_quotation_revision', { p_id: id }));
      return data as string;
    },

    async setDiscountRules(_actor, rules) {
      check(await sb.rpc('replace_discount_rules', { p_rules: rules }));
    },

    async updateProduct(_actor, id, patch) {
      check(
        await sb.rpc('update_product_pricing', {
          p_id: id,
          p_cogs: patch.cogs ?? null,
          p_base_price: patch.basePrice ?? null,
          p_stock: patch.stock ?? null,
          p_brand: patch.brand ?? null,
        })
      );
    },

    async setQuoteCode(_actor, userId, code, lastNo) {
      check(await sb.rpc('set_quote_code', { p_user: userId, p_code: code, p_last_no: lastNo ?? null }));
    },
    async quoteCounters() {
      const { data } = check(await sb.rpc('quote_counters_this_year'));
      return Object.fromEntries(((data ?? []) as Row[]).map(r => [r.code, Number(r.last_no)]));
    },

    async addUser(_actor, input): Promise<Result> {
      try {
        await api('/api/users', { action: 'create', user: input });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
    },

    async updateUser(_actor, id, patch): Promise<Result> {
      try {
        await api('/api/users', { action: 'update', id, patch });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
    },
  };
}
