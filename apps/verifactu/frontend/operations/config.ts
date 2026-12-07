// Types of apps/verifactu/schemas/config.py, own_certificate.py and authorisation.py for the SDK; what they follow, in ./fields.
import type { ConfigOut } from '../operations-config';
import type { RepresentationModelOut, RepresentationSubmitIn } from './authorisation';
import type { NoInput } from './fields';

declare module '@erplora/ui/sdk' {
  interface Operations {
    'verifactu.config.get': { input: NoInput; output: ConfigOut };
    'verifactu.config.go_live': { input: NoInput; output: ConfigOut };
    'verifactu.config.back_to_testing': { input: NoInput; output: ConfigOut };
    'verifactu.certificate.upload': { input: { p12_base64: string; password: string }; output: ConfigOut };
    'verifactu.representation.submit': { input: RepresentationSubmitIn; output: ConfigOut };
    'verifactu.representation.model': { input: NoInput; output: RepresentationModelOut };
    'verifactu.certificate.remove': { input: NoInput; output: ConfigOut };
  }
}
