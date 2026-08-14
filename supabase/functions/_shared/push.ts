// deno-lint-ignore-file no-explicit-any
import webpush from 'npm:web-push@3.6.7';

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

interface SubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  device_id: string;
}

let configured = false;

function configureWebPush() {
  if (configured) return;
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:tigers-tickets@example.com';
  if (!publicKey || !privateKey) {
    throw new Error('VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY sind auf dem Server nicht konfiguriert.');
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
}

async function sendToSubscription(supabase: any, sub: SubscriptionRow, payload: PushPayload) {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
    );
  } catch (err) {
    // Abgelaufene/ungültige Subscriptions (Browser-Deinstallation, Ablauf) räumen wir sofort weg,
    // statt bei jedem künftigen Push erneut gegen sie zu laufen.
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode === 404 || statusCode === 410) {
      await supabase.from('subscriptions').delete().eq('id', sub.id);
    } else {
      console.error('Push fehlgeschlagen für', sub.endpoint, err);
    }
  }
}

export async function notifyUser(
  supabase: any,
  userId: string,
  payload: PushPayload,
  opts: { excludeDeviceRowId?: string } = {},
) {
  configureWebPush();
  const { data: devices } = await supabase.from('devices').select('id').eq('user_id', userId);
  const deviceIds = ((devices ?? []) as { id: string }[])
    .map((d) => d.id)
    .filter((id) => id !== opts.excludeDeviceRowId);
  if (deviceIds.length === 0) return;

  const { data: subs } = await supabase.from('subscriptions').select('*').in('device_id', deviceIds);
  await Promise.all(((subs ?? []) as SubscriptionRow[]).map((s) => sendToSubscription(supabase, s, payload)));
}

export async function notifyOthers(supabase: any, excludeUserId: string, payload: PushPayload) {
  configureWebPush();
  const { data: users } = await supabase.from('users').select('id').neq('id', excludeUserId);
  await Promise.all(((users ?? []) as { id: string }[]).map((u) => notifyUser(supabase, u.id, payload)));
}

export async function notifyAll(supabase: any, payload: PushPayload) {
  configureWebPush();
  const { data: subs } = await supabase.from('subscriptions').select('*');
  await Promise.all(((subs ?? []) as SubscriptionRow[]).map((s) => sendToSubscription(supabase, s, payload)));
}

export type NotificationPrefColumn = 'notify_free_lane' | 'notify_absence_bundle';

// Wie notifyUser, aber nur an Geräte, die den jeweiligen Push-Typ nicht abgeschaltet haben
// (devices.notify_free_lane / notify_absence_bundle) -- für die beiden neuen, bewusst
// sparsamen Abwesenheits-Pushes, die einzeln in den Einstellungen togglebar sein müssen.
export async function notifyUserWithPref(
  supabase: any,
  userId: string,
  prefColumn: NotificationPrefColumn,
  payload: PushPayload,
) {
  configureWebPush();
  const { data: devices } = await supabase.from('devices').select('id').eq('user_id', userId).eq(prefColumn, true);
  const deviceIds = ((devices ?? []) as { id: string }[]).map((d) => d.id);
  if (deviceIds.length === 0) return;

  const { data: subs } = await supabase.from('subscriptions').select('*').in('device_id', deviceIds);
  await Promise.all(((subs ?? []) as SubscriptionRow[]).map((s) => sendToSubscription(supabase, s, payload)));
}

export async function notifyOthersWithPref(
  supabase: any,
  excludeUserId: string,
  prefColumn: NotificationPrefColumn,
  payload: PushPayload,
) {
  configureWebPush();
  const { data: users } = await supabase.from('users').select('id').neq('id', excludeUserId);
  await Promise.all(
    ((users ?? []) as { id: string }[]).map((u) => notifyUserWithPref(supabase, u.id, prefColumn, payload)),
  );
}
