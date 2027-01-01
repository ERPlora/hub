// The tool that finds the operations that do what the person asks, by their words: the server searches what each operation
// and each task of the manuals says (`base.operation.find`), in the apps that are on and within the role of the person.
import type { AssistantPageTool } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';

const NOTHING = 'Nothing matches those words. Search again with other words, or look in the index for the app that does it.';

/** The person's words are not the manuals', and the manuals are written in two languages: the model says them in both. */
const FIND = {
  name: 'hub_find',
  description:
    "Finds the operations and the tasks of the business's apps that do what the person asks, by the words of their manual. Use it first when you are not sure which operation does it, and again with other words before you say that something cannot be done. It matches words, not meanings: write the action and the thing it is done to, each with its usual synonyms, in English and in Spanish whatever language the person speaks («print label sticker product item», «imprimir etiqueta pegatina producto artículo»). Keep the name of a channel or of a feature (WhatsApp, VeriFactu); leave out people, dates and amounts. It returns the contract of the operations that fit best, ready to run with no `hub_describe`; in `choose_from`, others that may fit, to read with `hub_describe`; and in `tasks`, what people do with them, each with the operations it calls, in order, whose steps you read with `base.help.get` and `{\"app\": \"<app>\", \"flow\": \"<id>\"}`.",
  parameters: {
    type: 'object',
    properties: {
      english: { type: 'string', maxLength: 200, description: 'The words in English.' },
      spanish: { type: 'string', maxLength: 200, description: 'The same words in Spanish.' },
    },
    required: ['english', 'spanish'],
    additionalProperties: false,
  },
};

export function findTool(client: LiveClient): AssistantPageTool {
  return {
    ...FIND,
    run: async ({ english, spanish }) => {
      const found = await client.api.call('base.operation.find', { english: String(english ?? ''), spanish: String(spanish ?? '') });
      return Object.keys(found.operations).length ? found : { ...found, note: NOTHING };
    },
  };
}
