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
  /** What matched: key, name or alias; empty if none. */
  matched_by: 'key' | 'name' | 'alias' | null;
}

/** An amount in cents of a category; ``date`` defaults to the business's today. */
export interface CalculateIn {
  /** The amount in whole cents of the business's currency (1250 = 12.50), with or without the tax as tax_included says. */
  amount: number;
  /** The tax category: its key (product.generic), its name (Restaurant — food) or an alias (beer). */
  tax_category_key: string;
  /** Country, ISO 3166-1 alpha-2 (ES, PT…). Empty = the business's country and region (a region may have a tax of its own, as IGIC in the Canary Islands); naming one asks for that country alone, with the region given. */
  country_code?: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW' | null;
  /** Region inside the country, ISO 3166-2 (ES-CN Canary Islands, ES-CE Ceuta, ES-ML Melilla); empty = the whole country. Empty with no country = the business's. */
  region_code?: string | null;
  /** The day of the operation (YYYY-MM-DD); empty = today in the business's time zone. */
  date?: string | null;
  /** True if the amount already includes the tax (a menu price). */
  tax_included?: boolean;
  /** True to get 0 % when no rule applies; otherwise that is an error, never a guess. */
  allow_missing_rate?: boolean;
}

/** Money in whole cents; the rest is the snapshot a sale line freezes, and the qualification. */
export interface CalculationOut {
  /** The taxable base (tax excluded), in cents. */
  base: number;
  /** The tax, in cents. */
  tax: number;
  /** Base plus tax, in cents: what is charged. */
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
  /** The exemption cause, on an exempt operation; empty otherwise. */
  tax_exempt_reason: string;
  /** Whether the amount included the tax. */
  tax_included: boolean;
  /** rule, or fallback_zero when 0 % was allowed. */
  source: 'rule' | 'fallback_zero';
  /** The day the rule was resolved for (YYYY-MM-DD). */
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
  /** Active: offered to choose for a product, a service or a menu. */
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
  /** Active: offered to choose for a product, a service or a menu. */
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
  /** Active: offered to choose for a product, a service or a menu. */
  is_active: boolean;
  /** The rate in force today where asked, in %, components included; empty without a rule. */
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
  /** The taxable base (tax excluded), in cents. */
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
  /** First day it applies (inclusive, YYYY-MM-DD); empty = since always. */
  valid_from?: string | null;
  /** Last day it applies (inclusive, YYYY-MM-DD); empty = for ever. */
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
  /** The last day the rule applies (inclusive, YYYY-MM-DD): the day before the new rate starts. */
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
  /** First day it applies (inclusive, YYYY-MM-DD); empty = since always. */
  valid_from?: string | null;
  /** Last day it applies (inclusive, YYYY-MM-DD); empty = for ever. */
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
  /** Only the components of this root rule, by its id. */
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
  /** First day it applies (YYYY-MM-DD); empty = since always. */
  valid_from: string | null;
  /** Last day it applies (YYYY-MM-DD); empty = for ever. */
  valid_to: string | null;
  /** Active; a deactivated rule applies to nothing new. */
  is_active: boolean;
  /** Last change, an ISO 8601 date and time with its offset. */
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
  /** Last change, an ISO 8601 date and time with its offset; empty = never changed. */
  updated_at: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Teach the inventory importer that an outside text (a CSV cell such as «cerveza» or «IVA 10») means a tax category. The text is kept lowercase with single spaces and must not exist yet; the category is named by its key, its name or an alias. */
    'tax.alias.create': { input: AliasIn; output: AliasOut };
    /** List the active aliases of the tax categories: outside texts (a CSV cell such as «beer» or «IVA 10») that the inventory importer reads as a category. Filter by part of the alias, the whole category key or the source (shipped with Taxes or learned by the business). Sorted by the column asked, with alias and id as the tie-break. */
    'tax.alias.list': { input: AliasListIn; output: Page_AliasOut_ };
    /** Read an outside text (a CSV cell such as «IVA 10», «beer» or «comida») as a tax category, without saving anything. It compares the text, lowercase and with single spaces, against the active categories' keys, then their names in any language of the Hub, then the active aliases, and answers with no category when nothing matches: never a similar one. tax.alias.create teaches a new alias. */
    'tax.alias.resolve': { input: AliasResolveIn; output: AliasResolveOut };
    /** Bring back a deactivated tax category of the business's own, named by its key or its name: it is offered to choose again. What still has it can be sold again with its rules; the opposite of tax.category.deactivate. */
    'tax.category.activate': { input: CategoryRefIn; output: CategoryOut };
    /** Create a tax category with its key (the one products and services link to, such as food.takeaway) and its name. It brings no rate: its rule is created next with tax.rule.create. The key is unique and never changes. */
    'tax.category.create': { input: CategoryIn; output: CategoryOut };
    /** Deactivate a tax category of the business's own, named by its key, its name or an alias: it is no longer offered for a product, a service or a menu. Whatever still has it cannot be sold until another category is chosen or it is brought back with tax.category.activate. What was sold does not change; a factory category is never deactivated. */
    'tax.category.deactivate': { input: CategoryRefIn; output: CategoryOut };
    /** Get one tax category by its key, its name or an alias, with its name in the reader's language and the rate it charges today. Used to check that a category exists before linking a product or a service to it. A deactivated category is found only by its exact key; none found is a not-found error. */
    'tax.category.get': { input: CategoryGetIn; output: CategoryNamedOut };
    /** List the tax categories products and services link to, each with the rate it charges today: the active ones, or the deactivated ones or all by status. Search by key, name or description, stored or translated; the rate column is read in the business's country and region unless a country is named. Sorted by the column asked, with key and id as the tie-break. */
    'tax.category.list': { input: CategoryListIn; output: Page_CategoryRowOut_ };
    /** Correct the name or the description of a tax category of the business's own, found by its key, its name or an alias. Its key never changes, a factory category is never changed and what was sold does not change; a field left out is kept. */
    'tax.category.rename': { input: CategoryRenameIn; output: CategoryOut };
    /** Calculate the tax of an amount in cents for a tax category: base, tax, total, the rate applied and the fiscal qualification of the operation. The category is named by its key, its name or an alias, and the rule is the one in force on the date given (the business's today by default) in the business's country and region, unless a country is named. Without an applicable rule it fails with tax.no_rate instead of guessing a rate, unless allow_missing_rate asks for 0 %. */
    'tax.rate.calculate': { input: CalculateIn; output: CalculationOut };
    /** Bring a deactivated tax rule back so it applies to new operations again, named by its id or by its country, region and category (the latest deactivated one). Refused if it would now overlap another active rule of the same country, region and category. */
    'tax.rule.activate': { input: RuleRefIn; output: RuleOut };
    /** Create up to 100 root tax rules at once (for example a country's VAT rates for a year), each with the checks of tax.rule.create. Either all are saved or none, and every refusal names its row; components are created one by one with tax.rule.create. */
    'tax.rule.bulk_create': { input: RuleBulkIn; output: RuleBulkOut };
    /** List the countries the business has tax rules for, once each and sorted: of all its rules, or only of the active or the deactivated ones. The Rules list offers these as its country filter. */
    'tax.rule.countries': { input: RuleCountriesIn; output: RuleCountriesOut };
    /** Create a tax rule: the rate in % of a tax category in a country, or one of its regions, between two dates, with its fiscal qualification. A qualification other than subject (exempt, not subject or reverse charge) charges no tax and takes rate 0. With parent_id it is a component, such as the equivalence surcharge, of that root rule. Two active rules of the same country, region and category cannot apply on the same day: the old one is ended the day before with tax.rule.end. */
    'tax.rule.create': { input: RuleIn; output: RuleOut };
    /** Deactivate a tax rule so it no longer applies to new operations, named by its id or by its country, region and category (the rule in force today). Its rate, dates and components are kept and issued invoices do not change; tax.rule.activate brings it back. A scheduled rate change ends the rule with tax.rule.end instead. */
    'tax.rule.deactivate': { input: RuleRefIn; output: RuleOut };
    /** Set the last day (inclusive) a tax rule applies, named by its id or by its country, region and category (the rule in force today). This is how a rate change is scheduled: end the current rule the day before the new rate starts, then create the new rule from that day with tax.rule.create. Issued invoices do not change. */
    'tax.rule.end': { input: RuleEndIn; output: RuleOut };
    /** List the tax rules: the rate of a category in a country or region between two dates, with its fiscal qualification and its components. Active rules by default; filter by country, part of the region, category, tax family, qualification, regime, root rule, rate range or status. Sorted by the column asked, with id as the tie-break; by category, a component (such as the equivalence surcharge) follows its root. */
    'tax.rule.list': { input: RuleListIn; output: Page_RuleOut_ };
    /** List the root rules a new component (such as the equivalence surcharge) may hang from in a country, region and category: tax.rule.create's parent_id. Roots of that country, region and category whatever their dates and status, that charge tax unless the component is at 0 %. Active first, then the newest first; an unknown category has none. */
    'tax.rule.parent_candidates': { input: RuleParentIn; output: Page_RuleOut_ };
    /** Tell whether the business's taxes are set up: how many active root rules of its country, or of the one named, are in force today. Zero means the till cannot price a sale until rules are created in Rules; it also says whether Taxes brings that country's rules ready (only Spain's). Any qualification and any tax family count (an exempt physiotherapist, a business in the Canary Islands), but only that country's: a business of another country also keeps Spain's factory rules, which never price its sales. */
    'tax.rule.status': { input: RuleStatusIn; output: RuleStatusOut };
    /** Read the business's tax country and region: the jurisdiction every sale and invoice is charged in, with the tax it declares and the regions it may keep. ES-CN is the Canary Islands (IGIC), ES-CE Ceuta and ES-ML Melilla (IPSI); an empty region is the whole country (VAT). */
    'tax.settings.get': { input: Record<string, never>; output: TaxSettingsOut };
    /** Keep the business's tax region: ES-CN (Canary Islands, IGIC), ES-CE (Ceuta, IPSI), ES-ML (Melilla, IPSI), or empty for the whole country (VAT). From then on every sale and invoice charges the rule of that region; a category without one cannot be charged there until it has it, because the national VAT never applies in those territories. */
    'tax.settings.update': { input: TaxSettingsIn; output: TaxSettingsOut };
  }
}
