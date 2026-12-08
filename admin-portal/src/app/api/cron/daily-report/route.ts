import type { SupabaseClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { isAuthorizedCronRequest } from '@/lib/server/cronAuth';
import { sendWebPushToAdmins } from '@/lib/server/webPush';
import { callWhatsAppServiceInternal } from '@/lib/server/whatsappProxy';
import { getSupabaseServiceRoleClient } from '@/lib/supabase/serviceRole';

function untypedFrom(client: SupabaseClient, table: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (client as any).from(table);
}

interface OrderSummaryRow {
  status: string;
  payment_status: string;
  payment_mode: string;
  amount: number;
}

interface LedgerSummaryRow {
  entry_type: 'income' | 'expense';
  payment_mode: 'cash' | 'upi';
  amount: number;
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized cron request.' },
      { status: 401 }
    );
  }

  const supabase = getSupabaseServiceRoleClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY is not configured.' },
      { status: 503 }
    );
  }

  try {
    const todayIst = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
    }).format(new Date());

    const startOfDayIstIso = `${todayIst}T00:00:00+05:30`;

    const [ordersRes, ledgerRes] = await Promise.all([
      untypedFrom(supabase, 'service_orders')
        .select('status, payment_status, payment_mode, amount')
        .gte('created_at', startOfDayIstIso),
      untypedFrom(supabase, 'ledger_entries')
        .select('entry_type, payment_mode, amount')
        .eq('entry_date', todayIst),
    ]);

    if (ordersRes.error) {
      return NextResponse.json(
        { ok: false, error: ordersRes.error.message },
        { status: 500 }
      );
    }
    if (ledgerRes.error) {
      return NextResponse.json(
        { ok: false, error: ledgerRes.error.message },
        { status: 500 }
      );
    }

    const orders = (ordersRes.data ?? []) as OrderSummaryRow[];
    const ledger = (ledgerRes.data ?? []) as LedgerSummaryRow[];

    const completedCount = orders.filter(
      (o) => o.status === 'completed' || o.status === 'ready'
    ).length;
    const pendingCount = orders.filter(
      (o) =>
        o.status === 'pending' ||
        o.status === 'processing' ||
        o.status === 'verification' ||
        o.status === 'document_missing'
    ).length;

    let cashIncome = 0;
    let cashExpense = 0;
    let upiIncome = 0;
    let upiExpense = 0;

    for (const row of ledger) {
      const amt = Number(row.amount ?? 0);
      if (row.payment_mode === 'cash') {
        if (row.entry_type === 'income') cashIncome += amt;
        else cashExpense += amt;
      } else {
        if (row.entry_type === 'income') upiIncome += amt;
        else upiExpense += amt;
      }
    }

    // Also tally paid service orders if ledger entries haven't been logged separately
    let paidOrderCash = 0;
    let paidOrderUpi = 0;
    for (const order of orders) {
      if (order.payment_status !== 'paid') continue;
      const amt = Number(order.amount ?? 0);
      if (order.payment_mode === 'cash') paidOrderCash += amt;
      if (order.payment_mode === 'upi') paidOrderUpi += amt;
    }

    const cashDisplay = ledger.length > 0 ? cashIncome - cashExpense : paidOrderCash;
    const upiDisplay = ledger.length > 0 ? upiIncome - upiExpense : paidOrderUpi;

    const netTotal = cashDisplay + upiDisplay;
    const totalExpenses = cashExpense + upiExpense;

    const whatsappMessage = [
      `*Daily Closing Report (${todayIst})*`,
      `• Orders Today: ${orders.length}`,
      `• Ready / Completed: ${completedCount}`,
      `• Still Pending: ${pendingCount}`,
      `• Cash Total: ₹${cashDisplay.toFixed(0)}`,
      `• UPI Total: ₹${upiDisplay.toFixed(0)}`,
      `• Expenses Logged: ₹${totalExpenses.toFixed(0)}`,
      `• Net Total: *₹${netTotal.toFixed(0)}*`,
    ].join('\n');

    const ownerPhone = process.env.OWNER_ALERT_PHONE?.trim() ?? '';
    const whatsappResult = ownerPhone
      ? await callWhatsAppServiceInternal('/api/whatsapp/send', {
          method: 'POST',
          body: { phone: ownerPhone, text: whatsappMessage },
        })
      : {
          ok: false,
          skipped: true,
          error: 'OWNER_ALERT_PHONE is not configured.',
        };

    const webPush = await sendWebPushToAdmins({
      title: `Daily Closing Report — ₹${netTotal.toFixed(0)} today`,
      body: `${orders.length} orders • Cash ₹${cashDisplay.toFixed(0)} • UPI ₹${upiDisplay.toFixed(0)}`,
      url: '/?tab=ledger',
      tag: `daily-report-${todayIst}`,
    });

    return NextResponse.json({
      ok: true,
      date: todayIst,
      summary: {
        totalOrders: orders.length,
        completedCount,
        pendingCount,
        cashTotal: cashDisplay,
        upiTotal: upiDisplay,
        netTotal,
      },
      whatsapp: {
        sent: Boolean(whatsappResult.ok),
        skipped: Boolean(whatsappResult.skipped),
        error: whatsappResult.error,
      },
      webPush,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Daily report cron failed.',
      },
      { status: 500 }
    );
  }
}
