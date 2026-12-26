// The booking page filled as a customer fills it, for the tests of the page: its services, a professional if she picks
// one, 5 March 2030 at 10:00, her name and her mobile. «Book» is the test's.
import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import { click, ionChecked, ionValue, settle } from './mount-online-booking';

/** The page's part `ob-preview-<testid>`. */
type Part = (testid: string) => HTMLElement | null;

export async function fillBooking(el: Part, { services = ['v1'], staff = '' } = {}): Promise<void> {
  for (const id of services) await ionChecked(el(`service-${id}`), true);
  if (staff) await ionValue(el('staff'), staff, 'ionChange');
  await pick(el('day'), '2030-03-05');
  await settle();
  await click(el('time-10:00'));
  await ionValue(el('name'), 'Marta Gil', 'ionInput');
  await ionValue(el('phone'), '612 345 678', 'ionInput');
}
