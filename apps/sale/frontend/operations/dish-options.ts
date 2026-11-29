declare module './lines' {
  interface ComboChoiceIn {
    /** The options of Modifiers chosen for the dish, in the order chosen (SALE-F42). */
    option_ids?: string[];
  }
}

declare module './orders' {
  interface ComboDishOut {
    /** The options of Modifiers chosen for it, by name. */
    modifiers: string[];
  }
}

declare module './sales' {
  interface SaleDishOut {
    /** The options charged inside it, by name. */
    modifiers: string[];
  }
}

export {};
