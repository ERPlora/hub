import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';

import { setThemeScale, themeScale } from '@erplora/ui/shell';

import { errorFrame, flush, memoryStorage, mountBase, subId } from '../__tests__/mount-base';
import { ionValue } from '../__tests__/mount-in-shell';
import { itReleasesOnLeave, pageEnters, pageLeft } from '../__tests__/page-view';
import { itKeepsWhatIsTypedWhileSaving } from '../__tests__/typed-while-saving';
import { onSessionChanged } from '../lib/access';
import type { Profile } from '../operations/profile';
import ProfilePage from './ProfilePage.vue';

const shell = vi.hoisted(() => ({ applyUserThemePreferences: vi.fn(), resetUserThemePreferences: vi.fn() }));
vi.mock('@erplora/ui/shell', async (original) => ({ ...(await original<typeof import('@erplora/ui/shell')>()), ...shell }));

const PROFILE: Profile = {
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

type Answer = (url: string, body: Record<string, unknown> | undefined) => Response;
const ok: Answer = (url, body) => {
  if (url.startsWith('/api/me/profile/update')) return Response.json({ ...PROFILE, ...body });
  if (url.startsWith('/api/me/preferences')) return Response.json({ ...body, language: body?.language || 'es' });
  if (url.startsWith('/api/me/pin')) return Response.json({ set: true });
  if (url.startsWith('/api/me/avatar/remove')) return Response.json({ avatar_url: '' });
  if (url.startsWith('/api/me/avatar')) return Response.json({ avatar_url: '/media/avatars/a.png' });
  return Response.json({});
};

async function profile(data: Profile | null = PROFILE, answer: Answer = ok, locale: 'en' | 'es' = 'en') {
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

async function chooseSpanish(wrapper: Awaited<ReturnType<typeof profile>>['wrapper']): Promise<void> {
  wrapper.get('[data-testid="profile-language"]').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'es' } }));
  await flush();
}

let device: Storage;

beforeEach(() => {
  shell.applyUserThemePreferences.mockReset();
  shell.resetUserThemePreferences.mockReset();
  device = memoryStorage();
  vi.stubGlobal('localStorage', device);
  setThemeScale(100);
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('ProfilePage — who I am', () => {
  it('heads with the person, their role and the account summary’s name', async () => {
    const { wrapper } = await profile();
    const summary = wrapper.get('[data-testid="profile-summary"]');
    expect(summary.attributes('aria-label')).toBe('Account summary');
    expect(summary.text()).toContain('Ana López');
    expect(summary.text()).toContain('Owner');
    expect(wrapper.text(), 'what the page is for, the help says').not.toContain('Your identity and your personal preferences');
  });

  it('shows the role that rules here as the hub names it: a role of the business by its own name, never the invitation’s', async () => {
    const { wrapper } = await profile({ ...PROFILE, role: 'ZZA5-Camarero' }, ok, 'es');
    const summary = wrapper.get('[data-testid="profile-summary"]').text();
    expect(summary).toContain('ZZA5-Camarero');
    expect(summary).not.toContain('base.profile.roles');
    expect(wrapper.text()).toContain('Rol en este negocio: ZZA5-Camarero');
  });

  it('without a role, says none', async () => {
    const { wrapper } = await profile({ ...PROFILE, role: '' });
    expect(wrapper.find('.profile__role').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Role in this business');
  });

  it('«Save my details» saves the name and the contact email', async () => {
    const { wrapper, calls, type } = await profile();
    await type('profile-first-name', 'Ana María');
    await type('profile-email', 'ana.maria@bar.example');
    await wrapper.get('[data-testid="profile-save"]').trigger('click');
    await flush();
    expect(calls('/api/me/profile/update')).toEqual([
      { first_name: 'Ana María', last_name: 'López', contact_email: 'ana.maria@bar.example' },
    ]);
    expect(wrapper.get('[data-testid="profile-saved"]').text()).toBe('Profile saved');
  });

  itKeepsWhatIsTypedWhileSaving(async () => {
    const s = await profile();
    await s.type('profile-first-name', 'Ana María');
    const saved = { ...PROFILE, first_name: 'Ana María' };
    const value = (testid: string) => (s.wrapper.get(`[data-testid="${testid}"]`).element as HTMLInputElement).value;
    return {
      ...s,
      answer: saved,
      save: () => s.wrapper.get('[data-testid="profile-save"]').trigger('click'),
      type: () => s.type('profile-last-name', 'Gil Prado'),
      live: () => s.result(s.call, 'base.profile.get', saved, 2),
      shown: () => [value('profile-first-name'), value('profile-last-name'), s.wrapper.find('[data-testid="profile-saved"]').exists()],
      typed: ['Ana María', 'Gil Prado', false],
    };
  });

  it('a saved name tells the shell its session changed, so the side menu takes it without a reload', async () => {
    const changed = vi.fn();
    const stop = onSessionChanged(changed);
    try {
      const { wrapper, type } = await profile();
      await type('profile-first-name', 'Ana María');
      await wrapper.get('[data-testid="profile-save"]').trigger('click');
      await flush();
      expect(changed).toHaveBeenCalledOnce();
    } finally {
      stop();
    }
  });

  it('a refused save says so, with the Hub’s reason, and keeps what was typed', async () => {
    const refuse: Answer = (url, body) =>
      url.startsWith('/api/me/profile/update')
        ? Response.json({ error: { code: 'invalid_payload', message: 'Enter a valid contact email.' } }, { status: 422 })
        : ok(url, body);
    const changed = vi.fn();
    const stop = onSessionChanged(changed);
    const { wrapper, type } = await profile(PROFILE, refuse);
    await type('profile-email', 'not-an-email');
    await wrapper.get('[data-testid="profile-save"]').trigger('click');
    await flush();
    const error = wrapper.get('[data-testid="profile-save-error"]');
    expect(changed).not.toHaveBeenCalled();
    expect(error.text()).toContain('Could not save the profile');
    expect(error.text()).toContain('Enter a valid contact email.');
    expect((wrapper.get('[data-testid="profile-email"]').element as HTMLInputElement & { value: string }).value).toBe(
      'not-an-email',
    );
    await type('profile-email', 'ana@example.com');
    expect(wrapper.find('[data-testid="profile-save-error"]').exists()).toBe(false);
    stop();
  });

  it('a profile that cannot be read offers only «Retry», nothing to save', async () => {
    const { wrapper, call, client } = await profile(null);
    call.push(errorFrame(subId(client, 'base.profile.get'), 'unexpected'));
    await flush();
    expect(wrapper.get('[data-testid="profile-load-error"]').text()).toContain('Could not load the profile');
    expect(wrapper.find('[data-testid="profile-retry"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="profile-save"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="profile-pin"]').exists()).toBe(false);
  });

  it('while it is read, it says so', async () => {
    const { wrapper } = await profile(null);
    expect(wrapper.get('[data-testid="profile-loading"]').text()).toBe('Loading your profile…');
  });
});

describe('ProfilePage — preferences', () => {
  it('a language is saved for the person and applied at once', async () => {
    const changed = vi.fn();
    const stop = onSessionChanged(changed);
    try {
      const { wrapper, calls } = await profile();
      const select = wrapper.get('[data-testid="profile-language"]');
      select.element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'es' } }));
      await flush();
      expect(calls('/api/me/preferences')).toEqual([{ language: 'es' }]);
      expect(wrapper.vm.$i18n.locale).toBe('es');
      expect(changed).toHaveBeenCalledOnce();
    } finally {
      stop();
    }
  });

  it('a mode and a palette are saved and painted', async () => {
    const { wrapper, calls } = await profile();
    const mode = wrapper.get('[data-testid="profile-mode"]');
    expect(mode.findAll('button[aria-pressed]').map((button) => [button.text(), button.attributes('aria-pressed')])).toEqual([
      ['System (auto)', 'true'],
      ['Light', 'false'],
      ['Dark', 'false'],
    ]);
    await mode.get('[data-testid="profile-mode-system"]').trigger('click');
    await flush();
    expect(calls('/api/me/preferences'), 'the mode on view, pressed again, is not saved: the business’s stays').toEqual([]);
    await mode.get('[data-testid="profile-mode-dark"]').trigger('click');
    await flush();
    await wrapper.get('[data-testid="profile-palette-forest"]').trigger('click');
    await flush();
    expect(calls('/api/me/preferences')).toEqual([
      { theme_mode: 'dark' },
      { palette: 'forest' },
    ]);
    expect(shell.applyUserThemePreferences).toHaveBeenLastCalledWith('dark', 'forest');
  });

  describe('a preference that is not saved', () => {
    const refuse: Answer = (url, body) =>
      url.startsWith('/api/me/preferences')
        ? Response.json({ error: { code: 'unexpected', message: 'The server is not answering.' } }, { status: 500 })
        : ok(url, body);
    const shownValue = (element: Element) => (element as HTMLElement & { value: string }).value;
    /** The mode its buttons say is the chosen one. */
    const pressedMode = (wrapper: VueWrapper) =>
      wrapper.findAll('[data-testid="profile-mode"] button[aria-pressed="true"]').map((button) => button.attributes('data-testid'));
    const chooseMode = async (wrapper: VueWrapper, mode: string) => {
      await wrapper.get(`[data-testid="profile-mode-${mode}"]`).trigger('click');
      await flush();
    };

    it('«profile-language» goes back to the saved choice and nothing is applied', async () => {
      const { wrapper } = await profile({ ...PROFILE, language: 'en', theme_mode: 'light' }, refuse);
      shell.applyUserThemePreferences.mockClear();
      await ionValue(wrapper.get('[data-testid="profile-language"]').element, 'es');
      expect(shownValue(wrapper.get('[data-testid="profile-language"]').element)).toBe('en');
      expect(wrapper.vm.$i18n.locale).toBe('en');
      expect(shell.applyUserThemePreferences).not.toHaveBeenCalled();
    });

    it('«profile-mode» goes back to the saved choice and nothing is applied', async () => {
      const { wrapper } = await profile({ ...PROFILE, language: 'en', theme_mode: 'light' }, refuse);
      shell.applyUserThemePreferences.mockClear();
      await chooseMode(wrapper, 'dark');
      expect(pressedMode(wrapper)).toEqual(['profile-mode-light']);
      expect(shell.applyUserThemePreferences).not.toHaveBeenCalled();
    });

    it('the palette’s mark stays on the saved one', async () => {
      const { wrapper } = await profile({ ...PROFILE, palette: 'ocean' }, refuse);
      await wrapper.get('[data-testid="profile-palette-forest"]').trigger('click');
      await flush();
      expect(wrapper.get('[data-testid="profile-palette-forest"]').attributes('aria-checked')).toBe('false');
      expect(wrapper.get('[data-testid="profile-palette-ocean"]').attributes('aria-checked')).toBe('true');
    });

    it('says the preferences were not saved, with the reason under it, until something else is chosen', async () => {
      const { wrapper } = await profile(PROFILE, refuse, 'es');
      await chooseMode(wrapper, 'dark');
      const error = wrapper.get('[data-testid="profile-prefs-error"]');
      expect(error.get('.heading').text()).toBe('No se pudieron guardar tus preferencias');
      expect(error.text()).toContain('The server is not answering.');
      expect(error.get('.box').attributes('role'), 'a screen reader says it at once').toBe('alert');
      await ionValue(wrapper.get('[data-testid="profile-scale"]').element, 80);
      expect(wrapper.find('[data-testid="profile-prefs-error"]').exists()).toBe(false);
    });

    it('of two changes in a row, the refused one goes back and says so, and the other one stays', async () => {
      const { wrapper, calls } = await profile({ ...PROFILE, language: 'en', theme_mode: 'light', palette: 'ocean' }, (url, body) =>
        (body && 'theme_mode' in body ? refuse : ok)(url, body),
      );
      await wrapper.get('[data-testid="profile-mode-dark"]').trigger('click');
      await wrapper.get('[data-testid="profile-palette-forest"]').trigger('click');
      await flush();
      expect(calls('/api/me/preferences')).toEqual([{ theme_mode: 'dark' }, { palette: 'forest' }]);
      expect(pressedMode(wrapper)).toEqual(['profile-mode-light']);
      expect(wrapper.get('[data-testid="profile-palette-forest"]').attributes('aria-checked')).toBe('true');
      expect(shell.applyUserThemePreferences).toHaveBeenLastCalledWith('light', 'forest');
      expect(wrapper.find('[data-testid="profile-prefs-error"]').exists()).toBe(true);
    });
  });

  it('the interface size goes from 60 % to 120 % and says it is kept on this device', async () => {
    const { wrapper } = await profile();
    const range = wrapper.get('[data-testid="profile-scale"]').element as HTMLElement & { min: number; max: number; step: number };
    expect([range.min, range.max, range.step]).toEqual([60, 120, 10]);
    expect(wrapper.text()).toContain('Scale the whole interface from 60% to 120%. It is saved on this device, for whoever uses it.');
  });

  it('an interface size is painted at once and remembered by this device, never by the account', async () => {
    const { wrapper, calls } = await profile();
    expect(wrapper.get('[data-testid="profile-scale-value"]').text()).toBe('100%');
    wrapper.get('[data-testid="profile-scale"]').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 70 } }));
    await flush();
    expect(calls('/api/me/preferences')).toEqual([]);
    expect(themeScale.value).toBe(70);
    expect(document.documentElement.style.zoom).toBe('70%');
    expect(device.getItem('erplora.device.interface-size')).toBe('70');
    expect(wrapper.get('[data-testid="profile-scale-value"]').text()).toBe('70%');
    expect(wrapper.find('[data-testid="profile-prefs-error"]').exists()).toBe(false);
  });

  it('a device that does not keep the size says so, and the size still applies', async () => {
    vi.stubGlobal('localStorage', { ...device, getItem: () => null, setItem: () => { throw new Error('quota'); } });
    const { wrapper } = await profile();
    wrapper.get('[data-testid="profile-scale"]').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 80 } }));
    await flush();
    expect(document.documentElement.style.zoom).toBe('80%');
    expect(wrapper.get('[data-testid="profile-prefs-error"]').text()).toBe(
      'This device could not keep the interface size: it applies until the page is reloaded.',
    );
  });

  it('«Use the business’s appearance» undoes the person’s own and leaves the device’s size', async () => {
    setThemeScale(120);
    const { wrapper, calls } = await profile({ ...PROFILE, theme_mode: 'dark', palette: 'forest' });
    await wrapper.get('[data-testid="profile-appearance-business"]').trigger('click');
    await flush();
    expect(calls('/api/me/preferences')).toEqual([{ theme_mode: '', palette: '' }]);
    expect(shell.resetUserThemePreferences).toHaveBeenCalled();
    expect(themeScale.value).toBe(120);
  });

  it('the device’s size is not the person’s appearance: alone, there is nothing of theirs to undo', async () => {
    setThemeScale(120);
    const { wrapper } = await profile();
    expect(wrapper.get('[data-testid="profile-appearance-business"]').attributes('disabled')).toBe('');
  });
});

describe('ProfilePage — my PIN', () => {
  it('with a PIN: the current one, the new one twice, «Change PIN»', async () => {
    const { wrapper, calls, type } = await profile();
    await type('profile-pin-current', '4826');
    await type('profile-pin-new', '9071');
    await type('profile-pin-repeat', '9071');
    await wrapper.get('[data-testid="profile-pin-save"]').trigger('click');
    await flush();
    expect(calls('/api/me/pin')).toEqual([{ pin: '9071', current: '4826' }]);
    expect(wrapper.get('[data-testid="profile-pin-saved"]').text()).toBe('PIN updated');
  });

  it('the current PIN takes the digits it has, also after the business changed the length a new one needs', async () => {
    const { wrapper } = await profile({ ...PROFILE, current_pin_length: 6, pin_length: 4 });
    const most = (testid: string) => (wrapper.get(`[data-testid="${testid}"]`).element as HTMLElement & { maxlength?: number }).maxlength;
    expect([most('profile-pin-current'), most('profile-pin-new'), most('profile-pin-repeat')]).toEqual([6, 4, 4]);
  });

  it('without one: «Set PIN», no current PIN asked', async () => {
    const { wrapper, calls, type } = await profile({ ...PROFILE, has_pin: false });
    expect(wrapper.find('[data-testid="profile-pin-current"]').exists()).toBe(false);
    await type('profile-pin-new', '9071');
    await type('profile-pin-repeat', '9071');
    expect(wrapper.get('[data-testid="profile-pin-save"]').text()).toBe('Set PIN');
    await wrapper.get('[data-testid="profile-pin-save"]').trigger('click');
    await flush();
    expect(calls('/api/me/pin')).toEqual([{ pin: '9071' }]);
  });

  it.each([
    ['907', '907', 'The PIN must have 4 digits.', 'El PIN debe tener 4 dígitos.'],
    ['9071', '9072', 'The two PINs do not match.', 'Los dos PIN no coinciden.'],
  ])('%s and %s: «%s», nothing is sent, and it is said again in the language chosen after it (hub#4440)', async (fresh, repeat, message, spanish) => {
    const { wrapper, calls, type } = await profile({ ...PROFILE, has_pin: false });
    await type('profile-pin-new', fresh);
    await type('profile-pin-repeat', repeat);
    await wrapper.get('[data-testid="profile-pin-save"]').trigger('click');
    await flush();
    expect(calls('/api/me/pin')).toEqual([]);
    expect(wrapper.get('[data-testid="profile-pin-error"]').text()).toBe(message);

    await chooseSpanish(wrapper);

    expect(wrapper.get('[data-testid="profile-pin-error"]').text()).toBe(spanish);
  });

  it('the Hub’s refusal (wrong current PIN, taken, too easy) is its sentence', async () => {
    const refuse: Answer = (url, body) =>
      url.startsWith('/api/me/pin')
        ? Response.json(
            { error: { code: 'base.pin_current_wrong', message: 'That is not your current PIN. Type it right to set a new one.' } },
            { status: 403 },
          )
        : ok(url, body);
    const { wrapper, type } = await profile(PROFILE, refuse);
    await type('profile-pin-current', '0000');
    await type('profile-pin-new', '9071');
    await type('profile-pin-repeat', '9071');
    await wrapper.get('[data-testid="profile-pin-save"]').trigger('click');
    await flush();
    expect(wrapper.get('[data-testid="profile-pin-error"]').text()).toBe(
      'That is not your current PIN. Type it right to set a new one.',
    );
    await type('profile-pin-current', '1111');
    expect(wrapper.find('[data-testid="profile-pin-error"]').exists()).toBe(false);
  });
});

describe('ProfilePage — a PIN typed and discarded on the way out', () => {
  type Opened = Awaited<ReturnType<typeof profile>>;
  const field = (m: Opened, testid: string) => m.wrapper.get(`[data-testid="${testid}"]`).element as Element & { value?: string };
  const pinShown = (m: Opened) => [
    ...['profile-pin-current', 'profile-pin-new', 'profile-pin-repeat'].map((testid) => field(m, testid).value ?? field(m, testid).getAttribute('value')),
    m.wrapper.find('[data-testid="profile-pin-error"]').exists(),
  ];
  const refused = () => Response.json({ error: { code: 'base.pin_taken', message: 'Taken' } }, { status: 409 });

  async function typedAndSaved(m: Opened): Promise<void> {
    await m.type('profile-pin-current', '4826');
    await m.type('profile-pin-new', '9071');
    await m.type('profile-pin-repeat', '9071');
    await m.wrapper.get('[data-testid="profile-pin-save"]').trigger('click');
    await flush();
  }

  async function leftAndBack(m: Opened, outOfSight: () => void = () => {}): Promise<void> {
    await m.router.push('/tax/settings');
    pageLeft(m.wrapper);
    outOfSight();
    await flush();
    await m.router.push('/profile');
    pageEnters(m.wrapper);
    await flush();
  }

  itReleasesOnLeave(async () => {
    const m = await profile();
    return { ...m, change: () => m.type('profile-pin-new', '9071'), shown: () => pinShown(m) };
  }, 'a new PIN typed and discarded on the way out is gone when My profile is opened again');

  it('a refused PIN discarded on the way out is gone, and so is why it was refused', async () => {
    const m = await profile(PROFILE, (url, body) => (url.startsWith('/api/me/pin') ? refused() : ok(url, body)));
    await typedAndSaved(m);
    await leftAndBack(m);
    expect(pinShown(m)).toEqual(['', '', '', false]);
  });

  it('a PIN on its way as the page is left is not discarded: refused out of sight, it is there with why', async () => {
    let refuse!: (response: Response) => void;
    const m = await profile(PROFILE, (url, body) => (url.startsWith('/api/me/pin') ? (new Promise((resolve) => (refuse = resolve)) as never) : ok(url, body)));
    await typedAndSaved(m);
    await leftAndBack(m, () => refuse(refused()));
    expect(pinShown(m)).toEqual(['4826', '9071', '9071', true]);
  });
});

describe('ProfilePage — what it says follows the language chosen here (hub#4440)', () => {
  it.each([
    ['a new photo', { content_type: 'image/png', name: 'me.png' }, 'Photo updated', 'Foto actualizada'],
    ['the photo removed', null, 'Photo removed', 'Foto quitada'],
  ])('the note of %s says it again in the new language', async (_what, chosen, english, spanish) => {
    const { wrapper } = await profile({ ...PROFILE, avatar_url: '/media/avatars/old.png' });
    const upload = wrapper.findComponent({ name: 'ImageUpload' });
    if (chosen) await upload.props('upload')(new File(['png'], chosen.name, { type: chosen.content_type }));
    else upload.vm.$emit('update:modelValue', null);
    await flush();
    expect(wrapper.get('[data-testid="profile-photo-note"]').text()).toBe(english);

    await chooseSpanish(wrapper);

    expect(wrapper.get('[data-testid="profile-photo-note"]').text()).toBe(spanish);
  });
});

describe('ProfilePage — Spanish', () => {
  it('names the summary and the cards in Spanish', async () => {
    const { wrapper } = await profile({ ...PROFILE, role: 'Propietario' }, ok, 'es');
    expect(wrapper.get('[data-testid="profile-summary"]').attributes('aria-label')).toBe('Resumen de la cuenta');
    expect(wrapper.text()).toContain('Datos de la cuenta');
    expect(wrapper.text()).toContain('Preferencias');
    expect(wrapper.text()).toContain('Propietario');
  });

  it('names each palette in Spanish, never by its English id', async () => {
    const { wrapper } = await profile(PROFILE, ok, 'es');
    const names = wrapper.findAll('.profile__palette-name').map((name) => name.text());
    expect(names).toEqual(['ERPlora', 'Terracota', 'Corporativo', 'Minimalista', 'Bosque', 'Océano', 'Violeta']);
  });

  it('and in English', async () => {
    const { wrapper } = await profile(PROFILE, ok, 'en');
    const names = wrapper.findAll('.profile__palette-name').map((name) => name.text());
    expect(names).toEqual(['ERPlora', 'Terracotta', 'Corporate', 'Minimal', 'Forest', 'Ocean', 'Violet']);
  });
});
