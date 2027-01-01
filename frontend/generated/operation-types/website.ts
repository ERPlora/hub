// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BaseImageUploadIn {
  /** The image's file name. */
  filename: string;
  /** image/jpeg, image/png or image/webp. */
  content_type: 'image/jpeg' | 'image/png' | 'image/webp';
  /** The file, in base64 (5 MB at most). */
  data_base64: string;
}

export interface BaseQrOut {
  format: 'png' | 'svg';
  /** The address the QR opens. */
  url: string;
  content_type: string;
  filename: string;
  content_base64: string;
}

export interface AboutSection {
  /** True: not on the page. */
  hidden: boolean;
  /** The section's heading; empty: its usual heading, in the visitor's language. */
  title: string;
  /** A few words about the business, in Markdown (no HTML). */
  text: string;
  /** A photo beside the text. */
  image: ImageRef | null;
}

export interface AboutSectionGiven {
  /** True: not on the page. */
  hidden?: boolean;
  /** The section's heading; empty: its usual heading, in the visitor's language. */
  title?: string;
  /** A few words about the business, in Markdown (no HTML). */
  text?: string;
  /** A photo beside the text. */
  image?: ImageRefGiven | null;
}

export interface CatalogGroupOut {
  /** The category; empty = items without one. */
  name: string;
  /** Its items, in the catalog's order. */
  items: CatalogItemOut[];
}

export interface CatalogItemOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The product's or the service's name. */
  name: string;
  /** What the customer pays, in cents of the business's currency, tax included; none = no price shown. */
  price: number | null;
  /** fixed, from (a minimum), hourly, free or none. */
  price_kind: 'fixed' | 'from' | 'hourly' | 'free' | 'none';
  /** A service's length, in minutes; none for a product. */
  minutes: number | null;
  /** The price as printed, in the visitor's language. */
  price_label: string;
  /** A product's description; empty for a service. */
  description: string;
  /** Where its photo is served; empty: none (the page shows its initial). */
  image_url: string;
  /** «Allergens: Gluten, Milk» in the visitor's language; empty: none. */
  allergens_label: string;
}

export interface CatalogOut {
  /** inventory or service; none = no catalog. */
  source: 'inventory' | 'service' | null;
  /** False: the page shows no price. */
  show_prices: boolean;
  /** By category, in their order; the items without one, last. */
  groups: CatalogGroupOut[];
}

export interface CatalogSection {
  /** True: not on the page. */
  hidden: boolean;
  /** The section's heading; empty: its usual heading for what it shows, in the visitor's language. */
  title: string;
  /** inventory (the products on sale) or service (the offered services); none = no catalog. */
  source: 'inventory' | 'service' | null;
  /** Only these categories of the source; empty = every category. */
  category_ids: string[];
  /** Whether the page shows the prices. */
  show_prices: boolean;
}

export interface CatalogSectionGiven {
  /** True: not on the page. */
  hidden?: boolean;
  /** The section's heading; empty: its usual heading for what it shows, in the visitor's language. */
  title?: string;
  /** inventory (the products on sale) or service (the offered services); none = no catalog. */
  source?: 'inventory' | 'service' | null;
  /** Only these categories of the source; empty = every category. */
  category_ids?: string[];
  /** Whether the page shows the prices. */
  show_prices?: boolean;
}

export interface CategoriesIn {
  /** inventory or service. */
  source: 'inventory' | 'service';
}

export interface CategoriesOut {
  /** The source's categories, in their order. */
  categories: CategoryOut[];
}

export interface CategoryOut {
  /** The category's id in Inventory or Services. */
  id: string;
  /** The category's name. */
  name: string;
}

export interface ContactSection {
  /** True: not on the page. */
  hidden: boolean;
  /** The section's heading; empty: its usual heading, in the visitor's language. */
  title: string;
  /** Phone number. */
  phone: string;
  /** WhatsApp number; without its country code, one of the business's country. */
  whatsapp: string;
  /** Email address. */
  email: string;
  /** Social profiles. */
  socials: Socials;
  /** Opening hours, one row per day; empty = not shown. */
  hours: DayHours[];
}

export interface ContactSectionGiven {
  /** True: not on the page. */
  hidden?: boolean;
  /** The section's heading; empty: its usual heading, in the visitor's language. */
  title?: string;
  /** Phone number. */
  phone?: string;
  /** WhatsApp number; without its country code, one of the business's country. */
  whatsapp?: string;
  /** Email address. */
  email?: string;
  /** Social profiles. */
  socials?: SocialsGiven;
  /** Opening hours, one row per day; empty = not shown. */
  hours?: DayHoursGiven[];
}

export interface Content {
  /** The bar on top: the business's name and logo (always shown). */
  topbar: TopbarSection;
  /** The header: the big title, a tagline and a cover photo (always shown). */
  hero: HeroSection;
  /** About us: a few words and a photo. */
  about: AboutSection;
  /** The products or services the page lists, with their prices. */
  catalog: CatalogSection;
  /** A grid of up to 12 photos (the work, the place, the team). */
  gallery: GallerySection;
  /** The business's rating and reviews on Google, read by the Hub. */
  reviews: ReviewsSection;
  /** Phone, WhatsApp, email, social profiles and opening hours. */
  contact: ContactSection;
  /** The address and a map link. */
  location: LocationSection;
  /** The line at the bottom (always shown). */
  footer: FooterSection;
}

export interface ContentGiven {
  /** The bar on top: the business's name and logo (always shown). */
  topbar?: TopbarSectionGiven;
  /** The header: the big title, a tagline and a cover photo (always shown). */
  hero?: HeroSectionGiven;
  /** About us: a few words and a photo. */
  about?: AboutSectionGiven;
  /** The products or services the page lists, with their prices. */
  catalog?: CatalogSectionGiven;
  /** A grid of up to 12 photos (the work, the place, the team). */
  gallery?: GallerySectionGiven;
  /** The business's rating and reviews on Google, read by the Hub. */
  reviews?: ReviewsSectionGiven;
  /** Phone, WhatsApp, email, social profiles and opening hours. */
  contact?: ContactSectionGiven;
  /** The address and a map link. */
  location?: LocationSectionGiven;
  /** The line at the bottom (always shown). */
  footer?: FooterSectionGiven;
}

/** The owner's two colours over the chosen palette's; the page, the bands and the text are derived from them (``palettes``). */
export interface CustomColours {
  /** The main colour (#rrggbb): buttons, links and the bold header. */
  primary: string;
  /** The second colour (#rrggbb): prices and details. */
  accent: string;
}

export interface DayHours {
  /** mon … sun. */
  day: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
  /** Empty = closed that day. */
  intervals: Interval[];
}

export interface DayHoursGiven {
  /** mon … sun. */
  day: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
  /** Empty = closed that day. */
  intervals?: Interval[];
}

/** Always on the page: the name, this text and «Log in». */
export interface FooterSection {
  /** A short line at the bottom (e.g. the legal name). */
  text: string;
}

/** Always on the page: the name, this text and «Log in». */
export interface FooterSectionGiven {
  /** A short line at the bottom (e.g. the legal name). */
  text?: string;
}

export interface GallerySection {
  /** True: not on the page. */
  hidden: boolean;
  /** The section's heading; empty: its usual heading, in the visitor's language. */
  title: string;
  /** Up to 12 uploaded photos (website.image.upload), in the order the page shows them; empty = no gallery. */
  images: ImageRef[];
}

export interface GallerySectionGiven {
  /** True: not on the page. */
  hidden?: boolean;
  /** The section's heading; empty: its usual heading, in the visitor's language. */
  title?: string;
  /** Up to 12 uploaded photos (website.image.upload), in the order the page shows them; empty = no gallery. */
  images?: ImageRefGiven[];
}

/** Always on the page: the big title under the top bar. */
export interface HeroSection {
  /** The page's big title. */
  title: string;
  /** A line under the title. */
  tagline: string;
  /** The cover photo. */
  cover: ImageRef | null;
}

/** Always on the page: the big title under the top bar. */
export interface HeroSectionGiven {
  /** The page's big title. */
  title?: string;
  /** A line under the title. */
  tagline?: string;
  /** The cover photo. */
  cover?: ImageRefGiven | null;
}

export interface ImageOut {
  /** The image's id, which the draft's content names it by. */
  id: string;
  /** Where the hub's address serves it. */
  url: string;
  /** image/jpeg, image/png or image/webp. */
  content_type: 'image/jpeg' | 'image/png' | 'image/webp';
  /** In pixels. */
  width: number;
  /** In pixels. */
  height: number;
  /** The file's size, in bytes. */
  size: number;
}

/** An uploaded image (``website.image.upload``): its id; the server writes its URL on every save and the name of its file on every read. */
export interface ImageRef {
  /** The image's id, as website.image.upload answered it. */
  id: string;
  /** Where the Hub serves it; written by the server. */
  url: string;
  /** The name of the file it was uploaded with, which is how the person calls it; written by the server on every read, never kept. */
  name: string;
}

/** An uploaded image (``website.image.upload``): its id; the server writes its URL on every save and the name of its file on every read. */
export interface ImageRefGiven {
  /** The image's id, as website.image.upload answered it. */
  id: string;
  /** Where the Hub serves it; written by the server. */
  url?: string;
  /** The name of the file it was uploaded with, which is how the person calls it; written by the server on every read, never kept. */
  name?: string;
}

export interface Interval {
  /** HH:MM, on the business's clock. */
  opens: string;
  /** HH:MM; earlier than opens = after midnight. */
  closes: string;
}

export interface LocationSection {
  /** True: not on the page. */
  hidden: boolean;
  /** The section's heading; empty: its usual heading, in the visitor's language. */
  title: string;
  /** The address, line by line. */
  address_lines: string[];
  /** A map link (https://…), opened in a new tab. */
  map_url: string;
}

export interface LocationSectionGiven {
  /** True: not on the page. */
  hidden?: boolean;
  /** The section's heading; empty: its usual heading, in the visitor's language. */
  title?: string;
  /** The address, line by line. */
  address_lines?: string[];
  /** A map link (https://…), opened in a new tab. */
  map_url?: string;
}

export interface PreviewOut {
  /** The draft, rendered as visitors would see it. */
  html: string;
}

export interface PublicSiteOut {
  /** The published version visitors see. */
  version: number;
  /** When it was last published (ISO 8601, UTC); none = never. */
  published_at: string | null;
  /** classic, modern, minimal or bold. */
  template: 'classic' | 'modern' | 'minimal' | 'bold';
  /** The page's colours (a palette) and its mode. */
  theme: Theme;
  /** What visitors see; a hidden section comes empty. */
  content: Content;
}

export interface PublicationOut {
  /** The version published last; 0 = never. */
  published_version: number;
  /** When it was last published (ISO 8601, UTC); none = never. */
  published_at: string | null;
  /** True: visitors see it at the hub's address; false: offline. */
  is_live: boolean;
}

export interface QrIn {
  /** png (to print) or svg (to scale). */
  format?: 'png' | 'svg';
  /** page (the website's address) or catalog (that address, right at its catalog). */
  target?: 'page' | 'catalog';
}

export interface ReviewOut {
  /** The author's name on Google. */
  author: string;
  /** The author's profile on Google Maps; empty = none. */
  author_uri: string;
  /** The author's initial, for the avatar. */
  initial: string;
  /** Five: on, half or off. */
  stars: ('on' | 'half' | 'off')[];
  /** «5 out of 5 stars», in the visitor's language. */
  stars_label: string;
  /** The review as written, cut to 280 characters. */
  text: string;
  /** The whole review when text was cut; empty otherwise. */
  full_text: string;
  /** How long ago it was written, in the visitor's language. */
  when: string;
  /** The review on Google Maps. */
  uri: string;
}

export interface ReviewsOut {
  /** False: nothing to show (no place, hidden, or nothing from Google yet). */
  available: boolean;
  /** The rating as the page prints it («4,7»). */
  rating_label: string;
  /** Five stars, rounded to the nearest half. */
  stars: ('on' | 'half' | 'off')[];
  /** The rating in words, in the visitor's language. */
  stars_label: string;
  /** «128 reviews on Google», in the visitor's language. */
  count_label: string;
  /** The place on Google Maps. */
  maps_uri: string;
  /** Google's page to write a review of the place. */
  write_uri: string;
  /** Up to five, most relevant first. */
  reviews: ReviewOut[];
}

export interface ReviewsSection {
  /** True: not on the page. */
  hidden: boolean;
  /** The section's heading; empty: its usual heading, in the visitor's language. */
  title: string;
  /** The business on Google Maps: the link of its page there (the address bar's or the Share button's) or its Place ID; the page shows its Google rating and reviews. Empty = no reviews. */
  place_ref: string;
}

export interface ReviewsSectionGiven {
  /** True: not on the page. */
  hidden?: boolean;
  /** The section's heading; empty: its usual heading, in the visitor's language. */
  title?: string;
  /** The business on Google Maps: the link of its page there (the address bar's or the Share button's) or its Place ID; the page shows its Google rating and reviews. Empty = no reviews. */
  place_ref?: string;
}

export interface ReviewsStatusOut {
  /** empty (no place), waiting (Google not asked yet), failed (Google's last answer was a failure), unavailable (this server cannot ask Google) or ready. */
  state: 'empty' | 'unavailable' | 'waiting' | 'failed' | 'ready';
  /** Google's rating, 1 to 5; none = not read. */
  rating: number | null;
  /** How many reviews Google counts for the place. */
  count: number;
  /** When Google answered what is shown. */
  fetched_at: string | null;
}

export interface SaveIn {
  /** classic, modern, minimal or bold. */
  template: 'classic' | 'modern' | 'minimal' | 'bold';
  /** The page's colours (a palette) and its mode. */
  theme?: ThemeGiven;
  /** What each section says; the same in any template. */
  content?: ContentGiven;
}

export interface SiteOut {
  /** classic, modern, minimal or bold. */
  template: 'classic' | 'modern' | 'minimal' | 'bold';
  /** The draft's colours (a palette) and its mode. */
  theme: Theme;
  /** The draft's content, section by section. */
  content: Content;
  /** 0 = never published. */
  published_version: number;
  /** When it was last published (ISO 8601, UTC); none = never. */
  published_at: string | null;
  /** True: visitors see the published version on the hub's address. */
  is_live: boolean;
  /** True: the draft differs from what is published. */
  has_changes: boolean;
  /** When the draft was last saved (ISO 8601, UTC); none = never. */
  updated_at: string | null;
  /** The hub's public address, where the site is. */
  public_url: string;
  /** Whether Google's rating and reviews of the draft's place are there. */
  reviews: ReviewsStatusOut;
}

export interface Socials {
  /** The Instagram profile (https://…). */
  instagram: string;
  /** The Facebook page (https://…). */
  facebook: string;
  /** The TikTok profile (https://…). */
  tiktok: string;
  /** The X profile (https://…). */
  x: string;
}

export interface SocialsGiven {
  /** The Instagram profile (https://…). */
  instagram?: string;
  /** The Facebook page (https://…). */
  facebook?: string;
  /** The TikTok profile (https://…). */
  tiktok?: string;
  /** The X profile (https://…). */
  x?: string;
}

export interface Theme {
  /** One of the curated palettes (ocean, forest, terracotta, slate, rose, sand, midnight, olive), each with a light and a dark version. */
  palette: 'ocean' | 'forest' | 'terracotta' | 'slate' | 'rose' | 'sand' | 'midnight' | 'olive';
  /** The owner's main and second colour over the palette's own; null = the palette's colours («Reset colours»). The palette's own pair is stored as null. */
  custom: CustomColours | null;
  /** light, dark, or auto: the visitor's device decides. */
  mode: 'light' | 'dark' | 'auto';
}

export interface ThemeGiven {
  /** One of the curated palettes (ocean, forest, terracotta, slate, rose, sand, midnight, olive), each with a light and a dark version. */
  palette?: 'ocean' | 'forest' | 'terracotta' | 'slate' | 'rose' | 'sand' | 'midnight' | 'olive';
  /** The owner's main and second colour over the palette's own; null = the palette's colours («Reset colours»). The palette's own pair is stored as null. */
  custom?: CustomColours | null;
  /** light, dark, or auto: the visitor's device decides. */
  mode?: 'light' | 'dark' | 'auto';
}

/** Always on the page: the logo, the business's name and «Log in» (to /auth/login). */
export interface TopbarSection {
  /** The business's name, as the page shows it. */
  name: string;
  /** The logo. */
  logo: ImageRef | null;
}

/** Always on the page: the logo, the business's name and «Log in» (to /auth/login). */
export interface TopbarSectionGiven {
  /** The business's name, as the page shows it. */
  name?: string;
  /** The logo. */
  logo?: ImageRefGiven | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** The categories the website's catalog may show: those of Inventory's products or of Services' services, as the source asks, in their order. A source whose app is off in the business answers none. website.site.save takes their ids in the catalog's category_ids. */
    'website.catalog.categories': { input: CategoriesIn; output: CategoriesOut };
    /** Uploads an image for the website (JPEG, PNG or WebP in base64, up to 5 MB and 8000 pixels a side) and answers the id the draft's content names it by. The same image again is the same file and the same id; a new one past the plan's storage space is refused with 409. */
    'website.image.upload': { input: BaseImageUploadIn; output: ImageOut };
    /** The published website's catalog as visitors see it now, with no session: its products or services by category, priced in the business's currency with tax. Read live and kept a minute, with its labels and allergens in the visitor's language. It answers 404 while the website is not published and online; past 60 reads a minute from one visitor, 429. */
    'website.public.catalog': { input: Record<string, never>; output: CatalogOut };
    /** The Google rating and reviews the published website shows, with no session, as the Hub keeps them: a read never asks Google. Their texts come in the visitor's language; available is false when there is nothing to show. It answers 404 while the website is not published and online; past 60 reads a minute from one visitor, 429. */
    'website.public.reviews': { input: Record<string, never>; output: ReviewsOut };
    /** What visitors see of the published website, with no session: its version, template, theme and content, each hidden section empty. It answers 404 while the website is off in the business or is not published and online; past 60 reads a minute from one visitor, 429. */
    'website.public.site': { input: Record<string, never>; output: PublicSiteOut };
    /** The QR of the business's public address, or of that address right at its catalog, as a PNG (to print) or an SVG (to scale) file to download. A client that accepts only JSON gets the file in base64, with its name and the address it opens. */
    'website.qr.get': { input: QrIn; output: BaseQrOut };
    /** The website's draft (template, theme and each section's content) and where it stands: the version published, whether it is online and unpublished changes. It also says the business's public address and whether Google's reviews of the draft's place are there. The draft comes whole, as website.site.save takes it back. */
    'website.site.get': { input: Record<string, never>; output: SiteOut };
    /** The draft rendered as visitors would see the public page, as HTML for the editor's frame, with the catalog and the other apps' links of this moment. Its links are not followed and search engines do not index it; what is published is read with website.public.site. */
    'website.site.preview': { input: Record<string, never>; output: PreviewOut };
    /** Publishes the website's draft as a new version: whoever opens the business's address sees it from now on, with a copy of the catalog as it is now. Later changes to the draft do not touch what is published until it is published again; website.site.unpublish takes it offline. */
    'website.site.publish': { input: Record<string, never>; output: PublicationOut };
    /** Saves the website's whole draft (template, theme and every section's content), which replaces the one kept; visitors see it only once it is published. Read it first with website.site.get and send it all back: a section left out goes back to empty. Images are ids of uploads (website.image.upload), whose addresses the server writes. */
    'website.site.save': { input: SaveIn; output: SiteOut };
    /** Takes the website offline: the business's address leads to the team's sign-in again, and nothing is lost. Publishing again goes on with the next version; a website already offline stays as it is. */
    'website.site.unpublish': { input: Record<string, never>; output: PublicationOut };
  }
}
