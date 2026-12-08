// `useRebooking()`: what the till offers once an appointment is charged whole, to book the next one
// (APPOINTMENT-F17), as salon software does. Its button is in the document window's footer while that window is open
// on a sale that comes from an appointment; a tap closes it and goes to the agenda by its address with the
// appointment charged, and Appointments opens its booking panel from there. It is offered only to someone who may
// book and while Appointments' settings (its operation, by name: Sales does not require Appointments) ask for it;
// settings that cannot be read (Appointments off in the business, no network) offer nothing and say nothing: the
// paper is not at stake.
import { useCommand } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, type ComputedRef, type Ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';

export interface Rebooking {
  /** The document window offers to book the next appointment now. */
  offers: ComputedRef<boolean>;
  /** Closes the document window and goes to the agenda with the appointment charged; nothing when there is none. */
  bookNext(): void;
}

export function useRebooking(open: Ref<boolean>, appointmentId: Ref<string | null>): Rebooking {
  const session = useSession();
  const router = useRouter();
  const read = useCommand('appointment.settings.get');
  const allowed = shallowRef(false);
  const mayBook = computed(() => session.can('appointment.add_appointment') || session.can('appointment.add_own_appointment'));
  /** Each time the window or its appointment changes, a new ask: an answer to an older one is dropped. */
  let asked = 0;

  watch(
    () => [open.value, appointmentId.value] as const,
    async ([isOpen, id]) => {
      const mine = ++asked;
      allowed.value = false;
      if (!isOpen || !id || !mayBook.value) return;
      try {
        const settings = await read.run({});
        if (mine === asked) allowed.value = settings.offer_rebooking;
      } catch {
        // Unreadable settings offer nothing.
      }
    },
    { immediate: true },
  );

  function bookNext(): void {
    const id = appointmentId.value;
    if (!id) return;
    open.value = false;
    void router.push({ path: '/appointment/agenda', query: { rebook: id } });
  }

  return { offers: computed(() => open.value && !!appointmentId.value && allowed.value && mayBook.value), bookNext };
}
