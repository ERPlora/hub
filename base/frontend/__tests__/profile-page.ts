// My profile mounted at its address with the profile it reads live and a fake API that answers what it saves.
import type { ProfileOut } from '../../../frontend/generated/operation-types/base';
import ProfilePage from '../pages/ProfilePage.vue';
import { flush, mountBase } from './mount-base';

export const PROFILE: ProfileOut = {
  first_name: 'Ana',
  last_name: 'López',
  contact_email: 'ana@bar.example',
  avatar_url: '',
  language: '',
  theme_mode: '',
  palette: '',
  role: 'Owner',
  has_pin: true,
  current_pin_length: 4,
  pin_length: 4,
};

export type Answer = (url: string, body: Record<string, unknown> | undefined) => Response;

export const ok: Answer = (url, body) => {
  if (url.startsWith('/api/me/profile/update')) return Response.json({ ...PROFILE, ...body });
  if (url.startsWith('/api/me/preferences')) return Response.json({ ...body, language: body?.language || 'es' });
  if (url.startsWith('/api/me/pin')) return Response.json({ set: true });
  if (url.startsWith('/api/me/avatar/remove')) return Response.json({ avatar_url: '' });
  if (url.startsWith('/api/me/avatar')) return Response.json({ avatar_url: '/media/avatars/a.png' });
  return Response.json({});
};

/** My profile with `data` read (none while `null`), `answer` for what it sends, `calls` of a path and `type` in a field. */
export async function profile(data: ProfileOut | null = PROFILE, answer: Answer = ok, locale: 'en' | 'es' = 'en') {
  const mounted = await mountBase(ProfilePage, {
    path: '/profile',
    routes: ['/profile'],
    locale,
    onApi: ({ url, init }) => answer(url, init.body ? JSON.parse(String(init.body)) : undefined),
  });
  const call = await mounted.live();
  if (data) await mounted.result(call, 'base.profile.get', data);
  const calls = (path: string) =>
    mounted.net.api.filter((c) => c.url.startsWith(path)).map((c) => (c.init.body ? JSON.parse(String(c.init.body)) : undefined));
  const type = async (testid: string, value: string) => {
    const field = mounted.wrapper.get(`[data-testid="${testid}"]`);
    (field.element as HTMLInputElement & { value: string }).value = value;
    field.element.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    await flush();
  };
  return { ...mounted, call, calls, type };
}
