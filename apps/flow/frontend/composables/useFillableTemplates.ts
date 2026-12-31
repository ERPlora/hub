// The WhatsApp templates an automation may send (WORKBOOK FLOW-F31, F13): the approved ones the inbox can fill, read live
// from it. The step's form chooses among them and «Try it» says the text of the one chosen.
import { useLive } from '@erplora/ui/sdk';

export const useFillableTemplates = () => useLive('whatsapp_inbox.template.list', { fillable: true, limit: 100 });
