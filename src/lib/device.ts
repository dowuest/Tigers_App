const DEVICE_ID_KEY = 'tigers.deviceId';
const AUTH_KEY = 'tigers.auth';
const ONBOARDED_KEY = 'tigers.onboarded';

export interface AuthedUser {
  id: string;
  name: string;
  color: string;
  emoji: string;
}

export interface DeviceAuth {
  deviceToken: string;
  user: AuthedUser;
}

export function getOrCreateDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function loadDeviceAuth(): DeviceAuth | null {
  const raw = localStorage.getItem(AUTH_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DeviceAuth;
  } catch {
    return null;
  }
}

export function saveDeviceAuth(auth: DeviceAuth) {
  localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
}

export function clearDeviceAuth() {
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(ONBOARDED_KEY);
}

export function hasCompletedOnboarding(): boolean {
  return localStorage.getItem(ONBOARDED_KEY) === '1';
}

export function markOnboardingComplete() {
  localStorage.setItem(ONBOARDED_KEY, '1');
}
