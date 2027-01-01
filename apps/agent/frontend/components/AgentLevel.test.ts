import { describe, expect, it } from 'vitest';

import { errorFrame, flush, mountAgent, READER, subId } from '../__tests__/mount-agent';
import AgentLevel from './AgentLevel.vue';

const SETTINGS = 'agent.settings.get';
const SAVE = '/api/agent/settings';

async function setup(level?: 'normal' | 'deep', options: Parameters<typeof mountAgent>[1] = {}) {
  const m = await mountAgent(AgentLevel, { locale: 'es', ...options });
  const call = await m.live();
  if (level) await m.result(SETTINGS, { level });
  const pressed = () => ['normal', 'deep'].filter((name) => m.find(`agent-level-${name}`).attributes('aria-pressed') === 'true');
  return { ...m, call, pressed };
}

describe('AgentLevel', () => {
  it('says how much the agent thinks and what choosing the other brings', async () => {
    const m = await setup('normal');
    expect(m.find('agent-level').text()).toContain('Cuánto piensa');
    expect(m.find('agent-level-deep').text()).toBe('Profundo');
    expect(m.find('agent-level').text()).toContain('En Profundo piensa más cada respuesta, y cada una cuenta como dos.');
    expect(m.pressed()).toEqual(['normal']);
  });

  it('saves the one chosen at once and tells the page', async () => {
    const m = await setup('normal', { answers: { [SAVE]: [200, { level: 'deep' }] } });
    await m.find('agent-level-deep').trigger('click');
    await flush();
    expect(m.sent().filter((call) => call.path === SAVE).map((call) => call.body)).toEqual([{ level: 'deep' }]);
    expect(m.pressed()).toEqual(['deep']);
    expect(m.wrapper.findComponent(AgentLevel).emitted('saved')).toHaveLength(1);
  });

  it('the one it has already is not saved again', async () => {
    const m = await setup('deep');
    await m.find('agent-level-deep').trigger('click');
    await flush();
    expect(m.sent().filter((call) => call.path === SAVE)).toEqual([]);
  });

  it('a change that is refused says why and goes back', async () => {
    const m = await setup('normal', { answers: { [SAVE]: [503, { error: { code: 'x', message: 'Prueba luego.' } }] } });
    await m.find('agent-level-deep').trigger('click');
    await flush();
    expect(m.find('agent-level-refused').text()).toContain('No se ha podido guardar el cambio.');
    expect(m.find('agent-level-refused').text()).toContain('Prueba luego.');
    expect(m.pressed()).toEqual(['normal']);
  });

  it('whoever does not manage the agent reads it and cannot touch it', async () => {
    const m = await setup('deep', { session: READER });
    expect(m.pressed()).toEqual(['deep']);
    expect(m.find('agent-level-normal').attributes('disabled')).toBeDefined();
  });

  it('waits with its shape, and says it when it cannot be read, with its retry', async () => {
    const m = await setup();
    expect(m.find('agent-level-loading').exists()).toBe(true);
    m.call.push(errorFrame(subId(m.client, SETTINGS), 'boom'));
    await flush();
    expect(m.find('agent-level-error').text()).toContain('No se ha podido leer cuánto piensa.');
    const streams = m.net.streams.length;
    await m.find('agent-level-retry').trigger('click');
    await flush();
    expect(m.net.streams.length).toBeGreaterThan(streams);
  });
});
