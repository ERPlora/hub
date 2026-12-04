// The shape of the screen a test of a sheet sets (`screen.phone`, `screen.desktop`), in place of base's `lib/phone`:
//   vi.mock('../../../../base/frontend/lib/phone', () => import('../__tests__/screen'));
import { ref } from 'vue';

export const screen = { phone: false, desktop: false };
export const usePhone = () => ref(screen.phone);
export const useDesktop = () => ref(screen.desktop);
