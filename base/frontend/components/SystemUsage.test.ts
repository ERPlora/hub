// System › «Usage and plan» (BASE-F40; it joins the old Resources and «Plan and limits»), for who runs the business: whoever
// opens it knows in one line whether to upgrade, sees what the plan includes the fullest first, and what no plan limits.
// What was not measured yet says so, never with a zero; the assistant, which waits on erplora.com, fails on its own row.
// «PostgreSQL», «Database of its own», «Cloud», CPU and memory are gone.
import { applySurface } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import type { AssistantUsage, PlanUsage } from '../operations/usage';
import { errorFrame, flush, subId } from '../__tests__/mount-base';
import {
  embed,
  FELL_SHORT,
  FIGURES,
  figures,
  freshEachTest,
  FULL_FILES,
  GB,
  MESSAGES,
  NEAR_FILES,
  OP,
  open,
  PLAN_URL,
  TOP_PLAN,
  WHATSAPP,
} from '../__tests__/system-usage';

freshEachTest();

describe('SystemUsage', () => {
  it('reads the usage live, saying so meanwhile', async () => {
    const m = await open();
    expect(m.client.stream.subscriptions(OP).map((sub) => sub.params)).toEqual([{}]);
    expect(m.part('loading').text()).toBe('Reading the system…');
  });

  it('nothing of what is gone is said', async () => {
    const m = await open(figures());
    expect(m.wrapper.text()).not.toMatch(
      /PostgreSQL|Database of its own|Shared database|Cloud|not measured per business|CPU|memory|Active yesterday/i,
    );
  });

  describe('what the hub does not know', () => {
    it('a demo says it is not measured, with no line, rows or plan', async () => {
      const m = await open(figures({ demo: true, known: false, plan_slug: null }));
      expect(m.part('demo').text()).toBe('Use is not measured in a demo: its data is deleted when it ends.');
      expect(m.wrapper.findAll('[data-testid^="system-usage-row-"]')).toEqual([]);
      expect(m.part('verdict').exists()).toBe(false);
      expect(m.part('information').exists()).toBe(false);
      expect(m.asked).toEqual([]);
    });

    it('without the plan: it says so, with what is in use and no bar, pill, verdict, plan or assistant', async () => {
      embed({ name: 'Bar', plan_url: PLAN_URL });
      const m = await open(
        figures({
          known: false,
          plan_slug: null,
          people: { used: 3, limit: null },
          devices: { used: 1, limit: null },
          apps: { used: 2, limit: null },
          files: { ...FIGURES.files, limit: null, percent: null, status: null },
          connections: { ...FIGURES.connections, limit: null, bigger_plan_gives_more: false },
        }),
      );
      expect(m.part('unknown').text()).toBe("We do not know this business's plan yet: it shows up as soon as erplora.com sends it.");
      expect(m.part('verdict').exists()).toBe(false);
      expect(m.part('upgrade').exists()).toBe(false);
      expect(m.wrapper.find('h2').exists()).toBe(false);
      expect(m.wrapper.find('[role="progressbar"]').exists()).toBe(false);
      expect(m.wrapper.find('.status-pill').exists()).toBe(false);
      expect(m.part('included-heading').text()).toBe('What you use');
      expect(m.row('people').text()).toContain('3');
      expect(m.row('people').text()).not.toContain('No limit');
      expect(m.row('files').text()).toContain('2 GB');
      expect(m.row('capacity').text()).toContain('2 connections');
      expect(m.row('assistant').exists()).toBe(false);
      expect(m.asked).toEqual([]);
    });
  });

  it('a failed read says so, with «Retry»', async () => {
    const m = await open();
    m.call.push(errorFrame(subId(m.client, OP), 'internal_error'));
    await flush();
    expect(m.part('error').text()).toContain('We could not read the system');
    expect(m.part('error').text()).toContain('The figures and the logs are not available right now. You can try again.');
    expect(m.part('retry').exists()).toBe(true);
  });

  it('a failed read after a good one keeps the figures', async () => {
    const m = await open(figures());
    m.call.push(errorFrame(subId(m.client, OP), 'internal_error'));
    await flush();
    expect(m.part('error').exists()).toBe(false);
    expect(m.row('files').exists()).toBe(true);
  });

  it('says it all in Spanish, with the flow’s words', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL });
    const m = await open(
      figures({ plan_slug: 'free', files: NEAR_FILES, connections: FELL_SHORT, meters: [WHATSAPP], people: { used: 5, limit: 5 } }),
      { locale: 'es' },
    );
    expect(m.wrapper.find('h2').text()).toBe('Plan Gratis');
    expect(m.part('upgrade').text()).toBe('Mejorar plan');
    expect(m.part('verdict').text()).toContain('Tienes que ampliar: tu negocio se queda sin capacidad en los momentos de más trabajo');
    expect(m.part('included-heading').text()).toBe('Lo que incluye tu plan');
    expect(m.row('files').text()).toContain('Archivos');
    expect(m.row('files').text()).toContain('4,2 GB de 5 GB');
    expect(m.row('files').text()).toContain('Cerca');
    expect(m.row('files').text()).toContain('Medido el 30 oct 2026');
    expect(m.row('people').text()).toContain('Personas');
    expect(m.row('people').text()).toContain('Completo');
    expect(m.row('apps').text()).toContain('Apps');
    expect(m.row('devices').text()).toContain('Dispositivos');
    expect(m.row('assistant').text()).toContain('Asistente');
    expect(m.row('assistant').text()).toContain('120 de 300 al mes');
    expect(m.row('whatsapp_inbox').text()).toContain('40 de 150 al mes');
    expect(m.row('capacity').text()).toContain('Capacidad');
    expect(m.row('capacity').text()).toContain('2 de 3 conexiones');
    expect(m.row('capacity').text()).toContain('Se quedó corta 4 veces esta semana');
    expect(m.part('information-heading').text()).toBe('Para tu información');
    expect(m.part('info-requests').text()).toContain('Peticiones este mes');
    expect(m.part('info-active').text()).toContain('Activas ahora');
    expect(m.part('info-month').text()).toContain('Últimos 30 días');
    expect(m.part('info-database').text()).toContain('Tamaño de la base');
    expect(m.part('info-database').text()).toContain('312 MB');
  });

  it('dice lo demás de la pantalla en español', async () => {
    const line = async (usage: PlanUsage, assistant: AssistantUsage | 'failed' = MESSAGES) => {
      const m = await open(usage, { locale: 'es', assistant });
      const said = m.part('verdict').text();
      m.wrapper.unmount();
      return said;
    };
    expect(await line(figures())).toContain('Tu plan te alcanza');
    expect(await line(figures({ files: NEAR_FILES }))).toContain('Te conviene ampliar: casi no te quedan archivos');
    expect(await line(figures({ files: FULL_FILES }))).toContain('Tienes que ampliar: ya no caben más archivos');
    expect(await line(figures(), { ...MESSAGES, used: 240 })).toContain('Te conviene ampliar: casi no te quedan mensajes del asistente este mes');
    expect(await line(figures(), { ...MESSAGES, used: 300 })).toContain('Tienes que ampliar: se han acabado los mensajes del asistente de este mes');
    expect(await line(figures({ meters: [{ ...WHATSAPP, used: 120 }] }))).toContain('Te conviene ampliar: casi no te quedan mensajes de WhatsApp este mes');
    expect(await line(figures({ meters: [{ ...WHATSAPP, used: 150 }] }))).toContain('Tienes que ampliar: se han acabado los mensajes de WhatsApp de este mes');
    expect(await line(figures({ people: { used: 5, limit: 5 } }))).toContain('Personas al completo: para añadir más, amplía el plan.');
    expect(await line(figures({ people: { used: 5, limit: 5 }, apps: { used: 10, limit: 10 } }))).toContain(
      'Personas y Apps al completo: para añadir más, amplía el plan.',
    );

    const top = await open(figures({ connections: TOP_PLAN, files: { ...FIGURES.files, limit: null, percent: null, status: null } }), { locale: 'es', assistant: { ...MESSAGES, limit: 0, used: 0 } });
    expect(top.part('verdict').text()).toContain('No hace falta que amplíes: ya tienes la capacidad máxima, pero a veces se queda corta.');
    expect(top.row('capacity').text()).toContain('Ya tienes la capacidad máxima: cuéntanoslo en «Reportar un problema».');
    expect(top.row('files').text()).toContain('2 GB · Sin límite');
    expect(top.row('assistant').text()).toContain('Tu plan no incluye asistente');
    top.wrapper.unmount();

    const failed = await open(figures({ meters: [{ ...WHATSAPP, used: 0, limit: 0 }], requests: { this_month: 3, since: '2026-10-09' } }), { locale: 'es', assistant: 'failed' });
    expect(failed.row('assistant').text()).toContain('No disponible ahora');
    expect(failed.row('whatsapp_inbox').text()).toContain('Tu plan no incluye WhatsApp');
    expect(failed.part('info-requests').text()).toContain('Desde el 9 oct 2026');
    failed.wrapper.unmount();

    applySurface('mobile');
    const managed = await open(figures({ connections: { ...FELL_SHORT, peak_today: null, busy_last_7_days: 1 }, files: { bytes: null, day: null, limit: 5 * GB, percent: null, status: null } }), { locale: 'es' });
    expect(managed.part('managed').text()).toBe('Los planes se gestionan desde tu cuenta de ERPlora, en erplora.com.');
    expect(managed.row('files').text()).toContain('Se mide cada noche: la primera cifra llega mañana.');
    expect(managed.row('capacity').text()).toContain('Todavía sin medir hoy.');
    expect(managed.row('capacity').text()).toContain('Se quedó corta 1 vez esta semana');
    managed.wrapper.unmount();

    const demo = await open(figures({ demo: true, known: false }), { locale: 'es' });
    expect(demo.part('demo').text()).toBe('En una demo no se mide el uso: sus datos se borran al terminar.');
    demo.wrapper.unmount();

    const unknown = await open(figures({ known: false, plan_slug: null }), { locale: 'es' });
    expect(unknown.part('unknown').text()).toBe('Todavía no conocemos el plan de este negocio: aparecerá en cuanto erplora.com lo envíe.');
    expect(unknown.part('included-heading').text()).toBe('Lo que usas');
  });
});
