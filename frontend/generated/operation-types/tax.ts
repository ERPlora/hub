// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface AliasIn {
  /** The outside text; kept lowercase with single spaces. */
  alias: string;
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). */
  tax_category_key: string;
  /** learned (the default) or shipped (factory). */
  source?: 'shipped' | 'learned';
}

/** The active aliases. */
export interface AliasListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Free text to search. Alias or category key. */
  search?: string | null;
  /** Part of the alias. */
  alias?: string | null;
  /** The key of the category, whole. */
  tax_category_key?: string | null;
  /** shipped (factory) or learned. */
  source?: 'shipped' | 'learned' | null;
  /** Column to sort by. */
  sort?: 'alias' | 'tax_category_key' | 'source' | 'is_active' | 'id';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface AliasOut {
  /** The alias's id. */
  id: string;
  /** The outside text. */
  alias: string;
  /** The key of its category. */
  tax_category_key: string;
  /** The name of its category, in the reader's language. */
  tax_category_name: string;
  /** shipped (factory) or learned. */
  source: 'shipped' | 'learned';
  /** Active. */
  is_active: boolean;
}

export interface AliasResolveIn {
  /** An outside text (a CSV cell: IVA 10, beer, comida) to read as a category. */
  text: string;
}

export interface AliasResolveOut {
  /** The text as compared (lowercase, single spaces). */
  text: string;
  /** The key of the category it is; empty if none. */
  tax_category_key: string | null;
  /** What matched: key, name or alias. */
  matched_by: 'key' | 'name' | 'alias' | null;
}

/** An amount in cents of a category; ``date`` defaults to the business's today. */
export interface CalculateIn {
  /** The amount in whole cents (10000 = 100.00). */
  amount: number;
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). */
  tax_category_key: string;
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). Empty = the business's country and region (a region may have a tax of its own, as IGIC in the Canary Islands); naming one asks for that country alone, with the region given. */
  country_code?: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW' | null;
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. Empty with no country = the business's. */
  region_code?: string | null;
  /** The day of the operation; empty = the business's today. */
  date?: string | null;
  /** True if the amount already includes the tax. */
  tax_included?: boolean;
  /** True to get 0 % when no rule applies; otherwise that is an error, never a guess. */
  allow_missing_rate?: boolean;
}

/** Money in whole cents; the rest is the snapshot a sale line freezes, and the qualification. */
export interface CalculationOut {
  /** The base, in cents. */
  base: number;
  /** The tax, in cents. */
  tax: number;
  /** Base plus tax, in cents. */
  total: number;
  /** The key of the category. */
  tax_category_key: string;
  /** The combined rate in %. */
  tax_rate_pct: string;
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). */
  tax_country_code: string;
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. */
  tax_region_code: string | null;
  /** The root rule applied; empty when 0 % was allowed. */
  tax_rule_id: string | null;
  /** The tax family declared (the root's). */
  tax_kind: string;
  /** Fiscal qualification: subject, subject_reverse (reverse charge), exempt, not_subject or not_subject_location (place of supply rules). Every class but subject charges no tax. */
  tax_operation_class: 'subject' | 'subject_reverse' | 'exempt' | 'not_subject' | 'not_subject_location';
  /** The regime code (01 = general). */
  tax_regime_key: string;
  /** The exemption cause, on an exempt operation. */
  tax_exempt_reason: string;
  /** Whether the amount included the tax. */
  tax_included: boolean;
  /** rule, or fallback_zero when 0 % was allowed. */
  source: 'rule' | 'fallback_zero';
  /** The day the rule was resolved for. */
  date: string;
  /** One entry per component: the root, then its components. */
  components: ComponentOut[];
}

export interface CategoryGetIn {
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). */
  key: string;
}

export interface CategoryIn {
  /** The key products and services link to; lowercase, starting with a letter; letters, digits, dots and underscores (product.books). It never changes. */
  key: string;
  /** The name shown. */
  name: string;
  /** An optional description. */
  description?: string;
  /** Mark it as a factory category (shown as «System»). */
  is_system?: boolean;
}

/** The categories (the active ones unless ``status`` says otherwise); each row says its rate in force today where ``country_code`` and ``region_code`` say. */
export interface CategoryListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Free text to search. Key, name or description, stored or translated. */
  search?: string | null;
  /** Part of the key. */
  key?: string | null;
  /** Part of the stored name. */
  name?: string | null;
  /** Part of the name as the reader sees it. */
  display_name?: string | null;
  /** Part of the description as the reader sees it. */
  display_description?: string | null;
  /** True: factory categories only; false: the business's own. */
  is_system?: boolean | null;
  /** active (the ones offered to choose), inactive (the deactivated ones) or all. */
  status?: 'active' | 'inactive' | 'all';
  /** Column to sort by. */
  sort?: 'key' | 'name' | 'display_name' | 'display_description' | 'is_system' | 'is_active' | 'id';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). Where the rate column is read; empty = the business's country and region. */
  country_code?: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW' | null;
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. */
  region_code?: string | null;
}

export interface CategoryNamedOut {
  /** The category's id. */
  id: string;
  /** The key products and services link to. */
  key: string;
  /** The stored name (English for a factory category). */
  name: string;
  /** The stored description. */
  description: string;
  /** The name to show, in the reader's language. */
  display_name: string;
  /** The description to show, in the reader's language. */
  display_description: string;
  /** A factory category («System»); otherwise the business's own. */
  is_system: boolean;
  /** Active. */
  is_active: boolean;
  /** How a person names the category, in the reader's language: its name and the rate it charges today in the business's country and region (Restaurant — food · 10%); its name alone without a rule. */
  label: string;
}

export interface CategoryOut {
  /** The category's id. */
  id: string;
  /** The key products and services link to. */
  key: string;
  /** The stored name (English for a factory category). */
  name: string;
  /** The stored description. */
  description: string;
  /** The name to show, in the reader's language. */
  display_name: string;
  /** The description to show, in the reader's language. */
  display_description: string;
  /** A factory category («System»); otherwise the business's own. */
  is_system: boolean;
  /** Active. */
  is_active: boolean;
}

export interface CategoryRefIn {
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). */
  tax_category_key: string;
}

/** A category of the business's own, corrected: its key never changes; what is left out stays as it is. */
export interface CategoryRenameIn {
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). */
  tax_category_key: string;
  /** The new name; left out, it is kept. */
  name?: string | null;
  /** The new description; left out, it is kept, and empty, it is cleared. */
  description?: string | null;
}

export interface CategoryRowOut {
  /** The category's id. */
  id: string;
  /** The key products and services link to. */
  key: string;
  /** The stored name (English for a factory category). */
  name: string;
  /** The stored description. */
  description: string;
  /** The name to show, in the reader's language. */
  display_name: string;
  /** The description to show, in the reader's language. */
  display_description: string;
  /** A factory category («System»); otherwise the business's own. */
  is_system: boolean;
  /** Active. */
  is_active: boolean;
  /** The rate in force today where asked, components included; empty without a rule. */
  rate_pct: string | null;
  /** Its qualification; empty without a rule. */
  operation_class: 'subject' | 'subject_reverse' | 'exempt' | 'not_subject' | 'not_subject_location' | null;
  /** What it charges today as its list says it, in the reader's words: its rate («21 %»), or the qualification of one that charges no tax («Exempt»); empty without a rule. */
  rate_label: string;
}

export interface ComponentOut {
  /** The rule of this component (the root, or one of its components). */
  rule_id: string;
  /** Its label, or its tax type. */
  label: string;
  /** Tax family: vat, igic (Canary Islands), ipsi (Ceuta and Melilla), surcharge, sales_tax, withholding, excise or import_duty. */
  tax_type: 'vat' | 'igic' | 'ipsi' | 'surcharge' | 'sales_tax' | 'withholding' | 'excise' | 'import_duty';
  /** Its rate in %. */
  rate_pct: string;
  /** The base, in cents. */
  base: number;
  /** Its quota, in cents. */
  tax: number;
}

export interface Page_AliasOut_ {
  /** The rows of this page. */
  rows: AliasOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_CategoryRowOut_ {
  /** The rows of this page. */
  rows: CategoryRowOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_RuleOut_ {
  /** The rows of this page. */
  rows: RuleOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface RuleBulkIn {
  /** 1 to 100 root rules, saved all or none. */
  rules: RuleBulkItem[];
}

export interface RuleBulkItem {
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). */
  country_code: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW';
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. */
  region_code?: string | null;
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). */
  tax_category_key: string;
  /** Fiscal qualification: subject, subject_reverse (reverse charge), exempt, not_subject or not_subject_location (place of supply rules). Every class but subject charges no tax. */
  operation_class?: 'subject' | 'subject_reverse' | 'exempt' | 'not_subject' | 'not_subject_location';
  /** The rate in %, 0 to 100, two decimals; 0 for a class that charges no tax. */
  rate_pct: number | string;
  /** Tax family: vat, igic (Canary Islands), ipsi (Ceuta and Melilla), surcharge, sales_tax, withholding, excise or import_duty. Empty: the family of the rule's territory (igic in ES-CN, ipsi in ES-CE and ES-ML, vat elsewhere). */
  tax_type?: 'vat' | 'igic' | 'ipsi' | 'surcharge' | 'sales_tax' | 'withholding' | 'excise' | 'import_duty' | null;
  /** Exemption cause of the jurisdiction (E1…E6 in Spain), only for an exempt rule. */
  exempt_reason?: string | null;
  /** Regime code of the jurisdiction; empty = the general one (01). */
  regime_key?: string | null;
  /** First day it applies (inclusive); empty = since always. */
  valid_from?: string | null;
  /** Last day it applies (inclusive); empty = for ever. */
  valid_to?: string | null;
}

export interface RuleBulkOut {
  /** The rules created, in the order sent. */
  rules: RuleOut[];
}

export interface RuleCountriesIn {
  /** Rules counted: active, inactive (deactivated) or all (the default). */
  status?: 'active' | 'inactive' | 'all';
}

export interface RuleCountriesOut {
  /** The countries (ISO 3166-1 alpha-2) the business has rules for, once each, sorted. */
  countries: string[];
}

export interface RuleEndIn {
  /** The rule's id. */
  id?: string | null;
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). With the category, instead of the id. */
  country_code?: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW' | null;
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. */
  region_code?: string | null;
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). With the country, instead of the id. */
  tax_category_key?: string | null;
  /** The last day the rule applies (inclusive): the day before the new rate starts. */
  valid_to: string;
}

/** A rule; with ``parent_id`` it is a component (the equivalence surcharge) of that root rule. */
export interface RuleIn {
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). */
  country_code: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW';
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. */
  region_code?: string | null;
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). */
  tax_category_key: string;
  /** Fiscal qualification: subject, subject_reverse (reverse charge), exempt, not_subject or not_subject_location (place of supply rules). Every class but subject charges no tax. */
  operation_class?: 'subject' | 'subject_reverse' | 'exempt' | 'not_subject' | 'not_subject_location';
  /** The rate in %, 0 to 100, two decimals; 0 for a class that charges no tax. */
  rate_pct: number | string;
  /** Tax family: vat, igic (Canary Islands), ipsi (Ceuta and Melilla), surcharge, sales_tax, withholding, excise or import_duty. Empty: the family of the rule's territory (igic in ES-CN, ipsi in ES-CE and ES-ML, vat elsewhere). */
  tax_type?: 'vat' | 'igic' | 'ipsi' | 'surcharge' | 'sales_tax' | 'withholding' | 'excise' | 'import_duty' | null;
  /** Exemption cause of the jurisdiction (E1…E6 in Spain), only for an exempt rule. */
  exempt_reason?: string | null;
  /** Regime code of the jurisdiction; empty = the general one (01). */
  regime_key?: string | null;
  /** First day it applies (inclusive); empty = since always. */
  valid_from?: string | null;
  /** Last day it applies (inclusive); empty = for ever. */
  valid_to?: string | null;
  /** The root rule this one is a component of (same country, region and category). */
  parent_id?: string | null;
  /** How the component is named in a breakdown (Recargo de equivalencia). */
  component_label?: string | null;
}

/** Active rules by default; ``region_code`` narrows by fragment, the other filters match whole. */
export interface RuleListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Free text to search. Category, country, region or qualification. */
  search?: string | null;
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). */
  country_code?: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW' | null;
  /** Part of the region (CN). */
  region_code?: string | null;
  /** The key of the category, whole. */
  tax_category_key?: string | null;
  /** Tax family: vat, igic (Canary Islands), ipsi (Ceuta and Melilla), surcharge, sales_tax, withholding, excise or import_duty. */
  tax_type?: 'vat' | 'igic' | 'ipsi' | 'surcharge' | 'sales_tax' | 'withholding' | 'excise' | 'import_duty' | null;
  /** Fiscal qualification: subject, subject_reverse (reverse charge), exempt, not_subject or not_subject_location (place of supply rules). Every class but subject charges no tax. */
  operation_class?: 'subject' | 'subject_reverse' | 'exempt' | 'not_subject' | 'not_subject_location' | null;
  /** The regime code, whole (01). */
  regime_key?: string | null;
  /** Only the components of this root rule. */
  parent_id?: string | null;
  /** Lowest rate, in %. */
  rate_min?: number | string | null;
  /** Highest rate, in %. */
  rate_max?: number | string | null;
  /** active (the default), inactive (deactivated) or all. */
  status?: 'active' | 'inactive' | 'all';
  /** Column to sort by; by category, a component follows its root. */
  sort?: 'tax_category_key' | 'country_code' | 'region_code' | 'rate_pct' | 'tax_type' | 'valid_from' | 'valid_to' | 'is_active' | 'operation_class' | 'regime_key' | 'id';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface RuleOut {
  /** The rule's id. */
  id: string;
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). */
  country_code: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW';
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. */
  region_code: string | null;
  /** The key of its category. */
  tax_category_key: string;
  /** The name of its category, in the reader's language. */
  tax_category_name: string;
  /** The rate in %. */
  rate_pct: string;
  /** Tax family: vat, igic (Canary Islands), ipsi (Ceuta and Melilla), surcharge, sales_tax, withholding, excise or import_duty. */
  tax_type: 'vat' | 'igic' | 'ipsi' | 'surcharge' | 'sales_tax' | 'withholding' | 'excise' | 'import_duty';
  /** Fiscal qualification: subject, subject_reverse (reverse charge), exempt, not_subject or not_subject_location (place of supply rules). Every class but subject charges no tax. */
  operation_class: 'subject' | 'subject_reverse' | 'exempt' | 'not_subject' | 'not_subject_location';
  /** Exemption cause, on an exempt rule. */
  exempt_reason: string | null;
  /** Regime code; empty = the general one. */
  regime_key: string | null;
  /** The root rule of a component; empty on a root rule. */
  parent_id: string | null;
  /** The label of a component. */
  component_label: string | null;
  /** The label of a component as the list names it under its root; empty on a root rule. */
  component: string | null;
  /** First day it applies; empty = since always. */
  valid_from: string | null;
  /** Last day it applies; empty = for ever. */
  valid_to: string | null;
  /** Active; a deactivated rule applies to nothing new. */
  is_active: boolean;
  /** Last change. */
  updated_at: string;
}

/** The slot of a new component: the roots it may hang from are the server's to say. */
export interface RuleParentIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). */
  country_code: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW';
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. */
  region_code?: string | null;
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). */
  tax_category_key: string;
  /** The component's rate in %: at 0 a root that charges no tax takes it too. */
  rate_pct?: number | string | null;
}

/** Which rule: its ``id``, or its country, region and category (by voice). By its slot, deactivating or ending names the active root rule in force today, and reactivating the most recent deactivated root rule of that slot. */
export interface RuleRefIn {
  /** The rule's id. */
  id?: string | null;
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). With the category, instead of the id. */
  country_code?: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW' | null;
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. */
  region_code?: string | null;
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). With the country, instead of the id. */
  tax_category_key?: string | null;
}

export interface RuleStatusIn {
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). Empty: the business's own, the one erplora.com registered (Spain without one). */
  country_code?: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW' | null;
}

export interface RuleStatusOut {
  /** The country counted: the one asked, or the business's. */
  country_code: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW';
  /** Active root rules in force today in that country (another country's never count). */
  matching_rules: number;
  /** True when at least one applies: the till can price a sale. */
  configured: boolean;
  /** True when Taxes brings that country's rules ready (only Spain's); otherwise the business creates its own in Rules. */
  factory_rules: boolean;
}

/** The business's region: one of its country's tax territories, or none (the whole country). */
export interface TaxSettingsIn {
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. One of the regions with taxes of their own of the business's country. */
  region_code?: string | null;
}

export interface TaxSettingsOut {
  /** The business's country, ISO 3166-1 alpha-2. */
  country_code: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW';
  /** The business's region (ES-CN, ES-CE, ES-ML); empty = the whole country. */
  region_code: string | null;
  /** The regions with taxes of their own the business may keep, in its country. */
  regions: string[];
  /** The tax the business's sales are declared with, its territory's: vat, igic (Canary Islands) or ipsi (Ceuta and Melilla). The one source every app names the tax by. */
  tax_kind: 'vat' | 'igic' | 'ipsi';
  /** Last change; empty = never changed. */
  updated_at: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** **How to call it:** ```js client.api.call('tax.alias.create', {...}) ``` With an API key: `POST /tax/aliases` **In the manual:** - Import products from a CSV or an Excel (`INVENTORY-F09`) - Teach a category alias by hand (`TAX-F14`) - Tell the Inventory importer which category a text is (`TAX-F15`) */
    'tax.alias.create': { input: AliasIn; output: AliasOut };
    /** Sorted by the column asked, ``alias`` and ``id`` as the tie-break. **How to call it:** ```js client.api.call('tax.alias.list', {...}) ``` With an API key: `GET /tax/aliases` **In the manual:** - View the category aliases (`TAX-F13`) - Tell the Inventory importer which category a text is (`TAX-F15`) */
    'tax.alias.list': { input: AliasListIn; output: Page_AliasOut_ };
    /** **How to call it:** ```js client.api.call('tax.alias.resolve', {...}) ``` With an API key: `GET /tax/aliases/resolve` **In the manual:** - Import products from a CSV or an Excel (`INVENTORY-F09`) - Import categories from a CSV or an Excel (`INVENTORY-F10`) - Tell the Inventory importer which category a text is (`TAX-F15`) */
    'tax.alias.resolve': { input: AliasResolveIn; output: AliasResolveOut };
    /** **How to call it:** ```js client.api.call('tax.category.activate', {...}) ``` With an API key: `POST /tax/categories/activate` **In the manual:** - Deactivate and restore a custom tax category (`TAX-F21`) */
    'tax.category.activate': { input: CategoryRefIn; output: CategoryOut };
    /** **How to call it:** ```js client.api.call('tax.category.create', {...}) ``` With an API key: `POST /tax/categories` **In the manual:** - Import products from a CSV or an Excel (`INVENTORY-F09`) - Create a custom tax category (`TAX-F02`) - Tell the Inventory importer which category a text is (`TAX-F15`) */
    'tax.category.create': { input: CategoryIn; output: CategoryOut };
    /** **How to call it:** ```js client.api.call('tax.category.deactivate', {...}) ``` With an API key: `POST /tax/categories/deactivate` **In the manual:** - Deactivate and restore a custom tax category (`TAX-F21`) */
    'tax.category.deactivate': { input: CategoryRefIn; output: CategoryOut };
    /** **How to call it:** ```js client.api.call('tax.category.get', {...}) ``` With an API key: `GET /tax/categories/detail` **In the manual:** - Create a custom tax category (`TAX-F02`) - Hand the rules and the categories to Sales, Invoicing, Inventory and Services (`TAX-F19`) */
    'tax.category.get': { input: CategoryGetIn; output: CategoryNamedOut };
    /** Sorted by the column asked, ``key`` and ``id`` as the tie-break; each row with today's rate. **How to call it:** ```js client.api.call('tax.category.list', {...}) ``` With an API key: `GET /tax/categories` **In the manual:** - Create a menu at a closed price (`COMBO-F02`) - Change the details of a menu, put it on sale or take it off sale (`COMBO-F03`) - Split the VAT of a menu (`COMBO-F09`) - Create a product (`INVENTORY-F01`) - Edit a product (`INVENTORY-F02`) - Create and edit a category (`INVENTORY-F06`) - Import products from a CSV or an Excel (`INVENTORY-F09`) - View the tax categories (`TAX-F01`) - Hand the rules and the categories to Sales, Invoicing, Inventory and Services (`TAX-F19`) - Deactivate and restore a custom tax category (`TAX-F21`) */
    'tax.category.list': { input: CategoryListIn; output: Page_CategoryRowOut_ };
    /** A category of the business's own, corrected: its key never changes; what is left out stays as it is. **How to call it:** ```js client.api.call('tax.category.rename', {...}) ``` With an API key: `POST /tax/categories/rename` **In the manual:** - Correct a custom tax category (`TAX-F20`) */
    'tax.category.rename': { input: CategoryRenameIn; output: CategoryOut };
    /** An amount in cents of a category; ``date`` defaults to the business's today. **How to call it:** ```js client.api.call('tax.rate.calculate', {...}) ``` With an API key: `GET /tax/rates/calculate` **In the manual:** - Take the order from the usual or the catalog (`SALES_ORDER-F02`) - Save the order to deliver it later (`SALES_ORDER-F05`) - Calculate the tax of an amount (`TAX-F18`) - Hand the rules and the categories to Sales, Invoicing, Inventory and Services (`TAX-F19`) */
    'tax.rate.calculate': { input: CalculateIn; output: CalculationOut };
    /** Which rule: its ``id``, or its country, region and category (by voice). By its slot, deactivating or ending names the active root rule in force today, and reactivating the most recent deactivated root rule of that slot. **How to call it:** ```js client.api.call('tax.rule.activate', {...}) ``` With an API key: `POST /tax/rules/activate` **In the manual:** - Deactivate and restore a rule (`TAX-F08`) */
    'tax.rule.activate': { input: RuleRefIn; output: RuleOut };
    /** **How to call it:** ```js client.api.call('tax.rule.bulk_create', {...}) ``` With an API key: `POST /tax/rules/bulk_create` **In the manual:** - Create several rules at once (`TAX-F12`) */
    'tax.rule.bulk_create': { input: RuleBulkIn; output: RuleBulkOut };
    /** **How to call it:** ```js client.api.call('tax.rule.countries', {...}) ``` With an API key: `GET /tax/rules/countries` **In the manual:** - View and filter the rules (`TAX-F03`) - Set up a business in the Canary Islands, Ceuta or Melilla (`TAX-F11`) */
    'tax.rule.countries': { input: RuleCountriesIn; output: RuleCountriesOut };
    /** A rule; with ``parent_id`` it is a component (the equivalence surcharge) of that root rule. **How to call it:** ```js client.api.call('tax.rule.create', {...}) ``` With an API key: `POST /tax/rules` **In the manual:** - Set the rate of a category in a country or region (`TAX-F04`) - Declare an exempt, not subject or reverse-charge operation (`TAX-F05`) - Add an equivalence surcharge to a rate (`TAX-F06`) - Set up a business in the Canary Islands, Ceuta or Melilla (`TAX-F11`) */
    'tax.rule.create': { input: RuleIn; output: RuleOut };
    /** Which rule: its ``id``, or its country, region and category (by voice). By its slot, deactivating or ending names the active root rule in force today, and reactivating the most recent deactivated root rule of that slot. **How to call it:** ```js client.api.call('tax.rule.deactivate', {...}) ``` With an API key: `POST /tax/rules/deactivate` **In the manual:** - Deactivate and restore a rule (`TAX-F08`) */
    'tax.rule.deactivate': { input: RuleRefIn; output: RuleOut };
    /** **How to call it:** ```js client.api.call('tax.rule.end', {...}) ``` With an API key: `POST /tax/rules/end` **In the manual:** - Change a rate from a date (`TAX-F07`) */
    'tax.rule.end': { input: RuleEndIn; output: RuleOut };
    /** Sorted by the column asked (by category, a component follows its root); ``id`` as the tie-break. **How to call it:** ```js client.api.call('tax.rule.list', {...}) ``` With an API key: `GET /tax/rules` **In the manual:** - View and filter the rules (`TAX-F03`) */
    'tax.rule.list': { input: RuleListIn; output: Page_RuleOut_ };
    /** Active first, the newest first; an unknown category has none. **How to call it:** ```js client.api.call('tax.rule.parent_candidates', {...}) ``` With an API key: `GET /tax/rules/parent_candidates` **In the manual:** - Add an equivalence surcharge to a rate (`TAX-F06`) */
    'tax.rule.parent_candidates': { input: RuleParentIn; output: Page_RuleOut_ };
    /** Whether the business can price a sale today: an active root rule in force in its country (TAX-F17). Any qualification and any tax family count (an exempt physiotherapist, a Canary business). Only that country's: a business of another country also keeps Spain's factory rules, which never price its sales (hub#996), so they never tell it its taxes are set up. **How to call it:** ```js client.api.call('tax.rule.status', {...}) ``` With an API key: `GET /tax/rules/status` **In the manual:** - Warn that rates are missing for the business's country (`TAX-F17`) */
    'tax.rule.status': { input: RuleStatusIn; output: RuleStatusOut };
    /** Nothing to say: a business has one set of tax settings. **How to call it:** ```js client.api.call('tax.settings.get', {}) ``` With an API key: `GET /tax/settings` **In the manual:** - Set up a business in the Canary Islands, Ceuta or Melilla (`TAX-F11`) */
    'tax.settings.get': { input: Record<string, never>; output: TaxSettingsOut };
    /** The business's region: one of its country's tax territories, or none (the whole country). **How to call it:** ```js client.api.call('tax.settings.update', {...}) ``` With an API key: `POST /tax/settings` **In the manual:** - Set up a business in the Canary Islands, Ceuta or Melilla (`TAX-F11`) */
    'tax.settings.update': { input: TaxSettingsIn; output: TaxSettingsOut };
  }
}
