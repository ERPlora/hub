// A sheet of the till mounted open in the sale app's harness, with the stream live: `open` follows its v-model, the
// props are read anew on each render (a test changes them through a ref) and `posts` lists what it sent.
import { type Component, h, ref } from 'vue';

import { type MountOptions, mountSale, settle } from '../../../__tests__/mount-sale';

export async function mountOpenSheet(sheet: Component, props: () => Record<string, unknown>, options: MountOptions = {}) {
  const open = ref(true);
  const m = await mountSale(
    { setup: () => () => h(sheet, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v), ...props() }) },
    options,
  );
  await settle();
  await m.live();
  const posts = () => m.sent().filter((c) => c.method === 'POST').map((c) => [c.path, c.body]);
  return { ...m, open, posts };
}
