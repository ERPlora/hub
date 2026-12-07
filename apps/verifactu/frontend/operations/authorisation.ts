// Types of apps/verifactu/schemas/authorisation.py for the SDK; what they follow, in ./fields.
import type { Representation } from './fields';

/** The documents of a signed authorisation (VERIFACTU-F05). */
export type RepresentationDocument = 'signed_model' | 'id_copy' | 'signature_sample' | 'representation_proof';

/** The signed authorisation: as the account says it, what this Hub sent and the steps it was told. */
export interface RepresentationOut {
  status: Representation;
  updated_at: string | null;
  reason: string;
  /** ERPlora's account has linked this business: the authorisation can be sent from here. */
  linked: boolean;
  /** Invoicing's issuer is a company: who signs for it and the proof of representation are asked. */
  company: boolean;
  submission: {
    version: number;
    submitted_at: string | null;
    document_type: 'dni' | 'nie';
    documents: RepresentationDocument[];
  } | null;
  /** Newest first. */
  history: { status: Representation; at: string; version: number | null; reason: string }[];
}

/** The signed authorisation and its documents, each a PDF in base64 (5 MB at most). */
export interface RepresentationSubmitIn {
  signer_tax_id?: string;
  signer_name?: string;
  signer_document_type: 'dni' | 'nie';
  signed_model_base64: string;
  id_copy_base64: string;
  signature_sample_base64?: string;
  representation_proof_base64?: string;
}

/** The official model (Anexo I of Convenio 17) with Invoicing's issuer written in, a PDF in base64. */
export interface RepresentationModelOut {
  filename: string;
  content_type: string;
  content_base64: string;
}

