// The topbar's chat window, open or closed: the bar's button asks for it and the chat's piece beside the pane shows it,
// so it outlives the bar's «⋮», where a narrow page lists the button.
import { shallowRef } from 'vue';

export const barWindowOpen = shallowRef(false);

export function openBarWindow(): void {
  barWindowOpen.value = true;
}
