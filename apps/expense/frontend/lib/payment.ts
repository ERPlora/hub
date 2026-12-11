type Translate = (key: string) => string;

/** Every screen names the payment of an expense the same way: «Pagada» or «Pendiente», never «Sí». */
export function paymentLabel(t: Translate, paid: boolean): string {
  return t(paid ? 'expense.list.paid' : 'expense.list.pending');
}

export function paymentOptions(t: Translate): { value: string; label: string }[] {
  return [true, false].map((paid) => ({ value: String(paid), label: paymentLabel(t, paid) }));
}
