## What it is for and who it is for
<!-- from WORKBOOK.md sha256:3282cc39e9e1 -->

Website gives your business a simple page of its own at its ERPlora address (your-business.erplora.com). You pick one
of four designs and its colours, fill in the sections you want (cover, about us, catalog, gallery, Google reviews,
contact and location) and publish it. Your customers see it when they open that address, and your team signs in from
its **Log in** button.

### In detail
<!-- from WORKBOOK.md sha256:d586ca077929 -->

Website gives each business a simple page of its own at its ERPlora address (your-business on erplora.com).
The owner picks one of four designs, fills in its sections (name and logo, title and cover photo, a few words about
the business, its catalog, a photo gallery, its Google reviews, how to get in touch, where it is) and its colours, hides what she does not use and
publishes. Whoever opens that address without having signed in sees the page; the team signs in from its **Log in**
button, which every template has and cannot be removed. While the page is not published (or has been taken offline),
the address still leads to the team's sign-in, as always.

It is meant like the pages of Square Online, Wix or Squarespace, but reduced to what a salon or a restaurant needs:
fixed sections, no dragging blocks around, no HTML or code of the user's. Changing the design loses nothing: the
content and the design are kept apart.

## Reference adopted
<!-- from WORKBOOK.md sha256:e0fa8a54c7ae -->

- **Square Online, Wix and Squarespace**: templates that swap without losing the content, sections shown or hidden, a
  real preview beside the editor on a computer and in its own tab on a phone, a draft apart from what is published,
  and **Publish** and **Take offline** («Unpublish») behind a confirmation. From them too the named palettes, each
  with its light and dark version, and the auto background that follows the device.
- **Square Online and Shopify**: the website's catalog comes from the POS's own products and services, by category
  and with their price, never typed twice; no category chosen = all.
- **Fresha and Booksy** (salons): the business's page with the gallery of its work, the opening hours with **today**
  highlighted, WhatsApp as the main button and how to get there.
- **Fresha, Booksy, Square Online and Toast's restaurant websites**: **Book** in the top menu and as the header's first
  button, to the business's own booking page, only while it takes bookings online.
- **Google Business Profile**: the rating, the number of reviews, **Write a review** and the reviews as Google gives
  them, with their author and date, as its attribution rules ask
  (https://developers.google.com/maps/documentation/places/web-service/policies).
- **Square's and Toast's QR**: a PNG to print and an SVG to enlarge without losing quality, and the link to copy.

## Before you start
<!-- from WORKBOOK.md sha256:45feeefa66b0 -->

- The app is in the **Organization** category and needs no other app. If the business has **Inventory** or
  **Services**, the Catalog section can show its products on sale or its offered services.
- Only the **owner** and the **admin** change, publish or take the page offline; the **manager** sees it and shares
  its address and its QR; the **employee** does not see it.
- For the **Google reviews**, the business needs its listing on Google Maps (its Google Business Profile): the link of
  that listing is pasted and ERPlora reads its rating and reviews from Google.

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Website
<!-- from WORKBOOK.md sha256:515e4f188915 -->
Here you prepare and publish the business's website. At the top you see whether it is online and at what address,
with **Save**, **Publish**, **Take offline**, **Share and QR** and, with the catalog on show, **Catalog QR**. Below, the editor (design, colours, background and
each section) and the preview as your customers will see it; when the screen has no room for both (on a tablet, on a
phone or with the assistant open beside it), the **Edit / Preview** tab switches between the two. What you change is kept in a draft, and your customers do not see it until you tap
**Publish**.

#### Detail
<!-- from WORKBOOK.md sha256:9a9c61d7b9f9 -->
At the top, the status: «Your website is not online yet…» (never published), «Your website is offline…» (taken
offline) or «Your website is online at …» (with the address), and «You have changes that are not published yet.»
when the draft has changed since the last publication. Next to it, **Save**, **Publish**, **Take offline** (only when
online), **Share and QR** (the QR icon) and, if the draft shows the catalog, **Catalog QR**, and whether everything is
saved or not.

Below, the editor and the preview. On a computer, side by side; when the screen has no room for both (on a tablet, on
a phone or with the assistant open beside it), an **Edit / Preview** tab switches between the two.

- **Design**: four cards with a drawing of each template in the palette's colours: **Classic** (centred and warm: the
  cover across the whole header under a veil, a serif title over a rule in the second colour and each section
  centred), **Modern** (a split header: title, tagline and buttons beside the framed photo, a heavy tight sans, a
  strong grid), **Minimal** (one narrow column with plenty of air, a serif reading face, light headings, thin rules
  between sections and the photo wide under the title) and **Bold** (a dark bar, a full-width header in the main
  colour with the photo tinted in it, huge capitals and strong buttons). All four suit a restaurant, a salon, a shop
  or a service.
- **Colours**: eight palettes as cards showing their colours on the light and the dark page, the chosen one
  highlighted: **Ocean**, **Forest**, **Terracotta**, **Slate**, **Rose**, **Sand**, **Midnight** and **Olive**; up to
  three to a row, and two when a name would not fit whole that way (a 375 px phone): a name is never split inside a
  word. Under
  them, two colour fields (**Main colour** and **Second colour**) with the chosen palette's: changing them makes the
  palette yours, and **Reset colours** then appears and gives the palette's own back. Choosing another palette shows
  its own (the changes to the previous one are dropped). Each palette has a light and a dark version and reads well in
  both (WCAG AA: text, links and buttons); with changed colours, the page, the bands and the text come from the two
  colours, and a colour that would not read is adjusted just enough.
- **Page background**: **Light**, **Dark** or **Auto** (the default): auto follows each visitor's device, dark when it
  is in dark mode and light otherwise; a note under it says so.
- **Sections**, in this order, each one folding:
  - **Top bar** (always on the page): business name (up to 80; empty = the one in **Settings › Business**, as it says
    under the field) and logo; **Log in** always.
  - **Header** (always): title (up to 80; empty = the business name), tagline (up to 160) and cover photo.
  - **About us**: **Show** switch, heading (empty = «About us»), text (up to 4000, with **bold**, lists and links in
    Markdown; no HTML; each line written is read on its own line, a list may start right under a sentence and a blank
    line separates paragraphs) and a photo.
  - **Catalog**: **Show**, heading (empty = «Our products» or «Our services»), **What to show** (Nothing, Products or
    Services; only those of the apps on in the business), the **Categories** (none chosen = all) and **Show prices**.
  - **Gallery**: **Show**, heading (empty = «Gallery») and up to 12 photos, in the order they will be seen: each with
    **Replace image** and **Remove** and the **Move up** and **Move down** arrows; **Add a photo** puts another one at
    the end while there is room, and a counter says how many there are («3 of 12 photos»).
  - **Google reviews**: **Show**, heading (empty = «What our customers say») and **Google Maps link or Place ID**: the
    link of the business's listing on Google Maps (the address bar's or its **Share** button's) or its Place ID (it
    starts with ChIJ). Below, a note says how they stand (WEBSITE-F12).
  - **Contact**: **Show**, heading, phone, WhatsApp (without a country code, a number of the business's country), email, Instagram, Facebook, TikTok and X
    (secure links, starting with https) and, if **Show opening hours** is on, the week's opening hours: each day open or closed and up
    to three time slots (a closing time earlier than the opening one runs past midnight).
  - **Location**: **Show**, heading, up to four address lines and a map link (secure, opened apart).
  - **Footer** (always): one line of text (for example, the company's legal name) and **Log in**. Below it goes the
    credit «© <year> ERPlora», linked to erplora.com: it is the same on every site and is not edited.
- The images (jpeg, png or webp, up to 5 MB and 8000 px a side) are uploaded from each image field: **Choose image**,
  and then its thumbnail, **Replace image** and **Remove**.
- **Preview**: the page as customers will see it with the current design and draft, at a computer's or a phone's
  width, and **Reload**. It reloads by itself after each save.

#### Share and QR
<!-- from WORKBOOK.md sha256:b1bd25bb4b7e -->
The window of a QR's card, the one of every QR of the Hub, with the card of the website's address: «Scan to
visit our website», its QR and «Website». At the foot, **Download PDF**, **Print on A4** and **Print on the receipt
printer**, which take the card out, and **Copy link** (its icon), **PNG** (to print) and **SVG** (to scale up without
losing quality), which give the address and its QR's image. **Catalog QR** opens the same window with the catalog's
card: «Scan to see our catalog», its QR and «Catalog»; its address is the page's ending in `#catalog`, which opens it
right at the catalog: it is the QR for the tables or the counter.

#### The public page
<!-- from WORKBOOK.md sha256:a95bd659dc1b -->
The chosen template with what is published, at the business's address: a sticky see-through top bar with the
logo, the name, the sections' menu (folded on a phone) and **Log in** (an outline pill); a header with the cover photo
(or, without one, a soft gradient of the palette, never empty), the title in large type, the tagline and two pills:
**Chat on WhatsApp** (or **Contact us**, to the contact section, without WhatsApp) and **Find us** (to the address);
without contact or address, one to the first section. Each section has a small line over its heading («Who we are»,
«What we offer», «Take a look», «Google reviews», «Get in touch», «Visit us») and its content in rounded cards: About us with its photo framed beside
the text; the catalog as a grid of cards (the product's photo or, without a photo, and for services, a gradient with the
initial; under the name, a service's duration, the product's description and its allergens, «Allergens: Gluten, Milk»;
the price in a pill; pills to jump between categories when there are two or more; the photos load as they come into
view, so a long menu is not downloaded whole on opening); the gallery as a grid of square, rounded photos (two
a row on a phone, three on a tablet, four on a computer) that grow a little under the pointer and open whole apart;
the Google reviews with the rating in large type, its stars (rounded to the half star) and «128 reviews on Google»,
the **See on Google** and **Write a review** buttons (they open on Google) and up to five cards with the author's
initial and name (linked to their profile), when they wrote it (linked to the review), its stars and its text as
written (cut at 280 characters, whole under the pointer), and below «Rating and reviews from», Google Maps and «The most
relevant first, as Google orders them.»;
the contact as chips with an icon (phone, email),
WhatsApp as a button and the socials as pills, and the opening hours as a list with **today** highlighted (the
business's day, in the hub's time zone; the deployment's without one), the two side by side on a computer and, when
there is only one of them, under the heading: centred if the heading is centred and at the start if it is on the left
(a lone chip takes its whole width); the address in a card with **Open the map**. A footer in columns:
the name and the footer's line, links to the sections and **Log in**, and last the credit «© <year> ERPlora» (opened
apart). If the business has turned on the chat's button in the **Chat** settings (it starts off) and has the chat
open (CHAT-F05), a round button with the chat's icon floats at the bottom right, without text («Write to <business>»
as its label and title; without a name, «Write to us»), and opens the business's chat in a window over the page, a
single card in the website's colours and letters, full screen on a phone, with the close button in its header; the bar
and the footer also carry «Chat», which opens the same window; the footer leaves room below so the end of the page is not covered. Motion is
only a hover's transition (and none
when the system asks for less). The browser's tab shows the logo or, without one, the name's initial in the main
colour. It adapts to phone, tablet and computer (Bootstrap 5.3) with no sideways scrolling, in the
chosen palette, light or dark; in auto it follows the visitor's device, also when it changes with the page open
(without JavaScript it shows light). The catalog is painted with what was published and, when the page
opens, refreshed with the products or services of that moment and their prices in the visitor's language and in the
business's currency (its country's). The rest of
the page's texts (Log in, the days, the default headings) come out in the browser's language (English or Spanish),
and in Spanish when the browser asks for neither, as a search engine does; what the owner writes, as written.

## States of each screen
<!-- from WORKBOOK.md sha256:9fd681291394 -->

| State | What the person sees |
|---|---|
| Loading | «Loading your website…» with a spinner; the preview, its spinner until the page arrives. |
| Never published | The notice «Your website is not online yet. Publish it so your customers can see it.» |
| Offline | «Your website is offline. Publish it to put it back online.» |
| Online | «Your website is online at …» and, with unpublished changes, «You have changes that are not published yet.» |
| Saving | «Saving…»; then «All changes saved», or «Unsaved changes» while there are changes. |
| Empty | Without Inventory or Services on, Catalog says «Turn on Inventory or Services to show your products or services here.»; the gallery without photos, «No photos yet: add the first one. They show in this order.»; without a Google link, «Paste the link to show your rating and reviews from Google.» |
| Error | On loading: «The website could not be loaded» with the reason. On saving: «The website could not be saved» and the message under each field, without losing what was typed. On publishing or taking offline: a notice. A preview that does not arrive: «The website could not be loaded» with **Reload the preview**. A catalog whose categories cannot be read: «The categories could not be loaded» under the selector. |
| App inactive | «This app is not available in this business» (BASE-F26). |
| No permission | Without the permission to see it: «Only the owner or an admin can change the website.» With the one to see it (manager): the status, **Share and QR**, **Catalog QR** if the page shows it and that same notice, without the editor. |

## Flows
<!-- from WORKBOOK.md sha256:4af1a06fea47 -->

| ID | Flow | State |
|---|---|---|
| WEBSITE-F01 | Fill in and save the draft | done |
| WEBSITE-F02 | Choose the design, the palette and the background | done |
| WEBSITE-F03 | Show or hide a section | done |
| WEBSITE-F04 | Upload an image | done |
| WEBSITE-F05 | Show the catalog | done |
| WEBSITE-F06 | See the preview | done |
| WEBSITE-F07 | Publish | done |
| WEBSITE-F08 | Take the page offline | done |
| WEBSITE-F09 | Share the address and the QR | done |
| WEBSITE-F10 | Visit the public page | done |
| WEBSITE-F11 | Show a photo gallery | done |
| WEBSITE-F12 | Show the Google reviews | done |
| WEBSITE-F13 | Read the dishes in the visitor's language | not done — the catalog shows the products as they were written (hub#2312) |

### WEBSITE-F01 Fill in and save the draft
<!-- from WORKBOOK.md sha256:2da778fb691e -->
Status: done (server, screen and e2e)
Actor: owner, administrator, assistant, API
Screen: Website
Steps:
1. Open **Website** and unfold a section.
2. Type: the draft saves on its own two seconds after the last change, or on **Save**; also when leaving the screen
   if something was left.
3. On top it reads «Saving…» and then «All changes saved» («Unsaved changes» while there are changes).
In: the template, the colours and the whole content of the nine sections. Images are named by their upload
(WEBSITE-F04); where they are served is written by the server.
Out: the saved draft; customers see nothing until it is published (WEBSITE-F07). Notice `website.site.updated`
(only if something changed). The WhatsApp is kept with its country code: one written without it («600 000 111») is a
number of the business's country (+34 600 000 111 in Spain).
If it fails: «The website could not be saved» and the reason under each field (an opening hour's, under its day), until that
field is corrected, without losing what was typed; a reason already said under its field is not repeated in the notice on
top, which then does not show. On **Save** or **Publish** the page goes to the first refused field
and unfolds its section if it was folded; when the draft saves on its own, the page does not move. The reasons: texts
too long, a link that does not start with https, «Enter a phone number: digits, spaces and an optional + in front.»,
«This is not a valid number of the business's country: check the digits or write it with its country code (+44…).»
(the WhatsApp),
«Enter a valid email address.», «The opening and the closing time cannot be the same.», «Each day can only appear
once.», «Paste the link of your business on Google Maps, or its Place ID.» or «This image was not uploaded to this
business's website: upload it again.».
With a refused change not corrected, leaving the screen first asks «Discard changes?»: «Keep editing» stays to
correct it and «Discard changes» leaves without it, without sending it again, and the page, opened again, shows the
saved draft.
Involved: WEBSITE-F02, WEBSITE-F03, WEBSITE-F04, WEBSITE-F11, WEBSITE-F12

### WEBSITE-F02 Choose the design, the palette and the background
<!-- from WORKBOOK.md sha256:418de0b20432 -->
Status: done (server, screen and e2e)
Actor: owner, administrator, assistant, API
Screen: Website
Steps:
1. In **Design**, tap one of the four cards: **Classic**, **Modern**, **Minimal** or **Bold**.
2. In **Colours**, tap one of the eight palettes and, if you want, change **Main colour** and **Second colour**;
   **Reset colours** gives the palette's own back.
3. In **Page background**, choose **Light**, **Dark** or **Auto**. It saves by itself, like the rest of the draft, and the preview
   shows it.
In: the template, the palette, the two own colours (or none: the palette's) and the background.
Out: the same content in another design or other colours; nothing is lost on changing. Notice
`website.site.updated`.
If it fails: a colour written wrong is not saved and the field says so:
«Write the colour as #RRGGBB, for example #1A73E8.». While it is still wrong, the top reads «Unsaved changes» and
leaving the screen (the bar's arrow, Android's Back or the menu) asks first «Discard changes?», without waiting for the
save: «Keep editing» keeps it to be corrected and «Discard changes» leaves with the saved colours.
Involved: WEBSITE-F01, WEBSITE-F06

### WEBSITE-F03 Show or hide a section
<!-- from WORKBOOK.md sha256:9de66cc3aa20 -->
Status: done (server, screen and e2e)
Actor: owner, administrator, assistant, API
Screen: Website
Steps:
1. Unfold **About us**, **Catalog**, **Gallery**, **Google reviews**, **Contact** or **Location**.
2. Turn its **Show** switch on or off (off, the list says «Hidden» under its name) and it saves by itself. The
   **Top bar**, the **Header** and the **Footer** have no switch: they are always there.
In: which sections are shown.
Out: what is hidden is not painted on the page nor given to visitors; it is kept to show it again. A section shown but
with nothing in it (no text nor photo, no catalog, no photos in the gallery, no Google reviews, no contact details, no
address nor map) is not painted either, nor its link in the menu. Notice `website.site.updated`.
If it fails: the same as when saving the draft; hiding never deletes what was written.
Involved: WEBSITE-F01, WEBSITE-F10

### WEBSITE-F04 Upload an image
<!-- from WORKBOOK.md sha256:6bdf23f9e47e -->
Status: done (server, screen and e2e)
Actor: owner, administrator, API
Screen: Website
Steps:
1. In the logo (**Top bar**), the cover photo (**Header**), the photo of **About us** or a photo of the **Gallery**,
   tap **Choose image** and pick the file.
2. Its thumbnail shows with **Replace image** and **Remove**; **Remove** empties the field (in the gallery, it takes
   the photo out of the list). It saves by itself, like the rest of the draft.
In: a jpeg, png or webp file of up to 5 MB and 8000 pixels a side; its content is checked, not only its name.
Out: the image kept in the business's file store under a name taken from its content (the same image twice is one
file), served from the business's own address and kept a year by the browser; the name of the file it was first
uploaded with is kept too, which is how the assistant names it. Notice `website.image.uploaded`.
If it fails: under the field: «The file did not arrive whole: choose it again.», «The file is empty.», «The image is
larger than 5 MB. Choose a smaller one.», «This file is not a PNG image.» (or JPEG, WEBP), «The image may be 8000 pixels
a side at most.» or, if the image does not fit in your plan's space (the same one Files' files take), «There is no
space left for that file…» with the space your plan includes, as in Files. An image uploaded before takes no more and
is accepted anyway.
Involved: WEBSITE-F01, WEBSITE-F11

### WEBSITE-F05 Show the catalog
<!-- from WORKBOOK.md sha256:4c42c81bb00f -->
Status: done (server, screen and e2e)
Actor: owner, administrator, assistant, API
Screen: Website
Steps:
1. Unfold **Catalog** and turn **Show** on.
2. In **What to show**, choose **Products** (Inventory's on sale: active, not sold out and not hidden from the
   website) or **Services** (those
   offered); only those of the apps on in the business are offered.
3. If you want, choose the **Categories** (none = **All categories**; one that is deleted stops counting, and when none
   is left they all show; one made or renamed in its app is offered as it is on coming back to Website) and whether
   prices show with **Show prices**. It saves by itself, like the rest of the draft.
In: the source, the chosen categories and whether prices show.
Out: on the preview and, once published, on the page: the catalog grouped by category in their order (what has no
category, last), up to 200 items, with pills to jump between categories when there are two or more: each one leaves
its category's heading just under the top bar, whether the bar takes one row or two. Each product carries its photo (its own or the image library's; without a photo, a gradient with its initial), its description and its
allergens by name, in the visitor's language («Allergens: Gluten, Milk»); each service, its duration. With Appointments
on, a service's price and length are the booking page's with no professional chosen: those of whoever does it, «From»
the lowest when they do not all charge the same and the service's length when they do not all take the same; without
Appointments, those of its record. Prices, in the business's currency (its country's) with its decimals; for a business
in Spain: «€15.00», «From €40.00», «€20.00 / hour» or «Free»; a variable price is not shown. Each price is what the
customer pays, as the till charges it: with its VAT when the business's prices do not carry it (Sales › Settings,
«Prices include VAT» off). A product sold by weight or by measure says what its price is for, as the tables' QR menu
does: «€32.00 / kg», «€6.50 / 100 g». Publishing keeps a copy, and the page refreshes it on opening with the products or
services of that moment; if the business's country changes, the page and the preview come out in the new currency at
once, without publishing again. Notice `website.site.updated`.
If it fails: without Inventory or Services on, the note «Turn on Inventory or Services to show your products or
services here.»; if the saved source is an app that was turned off, «Inventory is not on in this business: your page
shows no catalog until you turn it on or choose another source.» (or Services) and the page has no catalog, never an
error; if the categories cannot be read, «The categories could not be loaded» under the selector.
Involved: INVENTORY-F27, INVENTORY-F36, SERVICE-F10, WEBSITE-F07, WEBSITE-F10, WEBSITE-F13

### WEBSITE-F06 See the preview
<!-- from WORKBOOK.md sha256:25fa911a355c -->
Status: done (server, screen and e2e)
Actor: owner, administrator
Screen: Website
Steps:
1. On a computer the preview is beside the editor; on a tablet, on a phone or with the assistant open beside it, tap
   the **Preview** tab (**Edit** goes back to the editor).
2. **Computer** shows it as in a computer's window, shrunk to fit its box, and **Phone** at a phone's width; **Reload
   the preview** asks for it again, and it reloads on its own after each save and on coming back to Website from
   another screen, with whatever the other apps changed meanwhile (a product hidden or shown again, its price, its
   name).
In: the saved draft.
Out: the draft painted by the same code as the public page, with the design, the colours and the catalog of that
moment and what the business's other apps put on it: «Our menus», **Book** (also the header's first button) and
«Chat» with its round button, when the public page carries them (WEBSITE-F10). Links are not followed (nor does the
chat's button open its window) and search engines do not index it. Without reviews kept, it says where they will be.
If it fails: while it comes, its spinner; if it does not come, «The website could not be loaded» with **Reload the
preview**.
Involved: WEBSITE-F01, WEBSITE-F02, WEBSITE-F05, WEBSITE-F10, WEBSITE-F12

### WEBSITE-F07 Publish
<!-- from WORKBOOK.md sha256:1ca6e7023242 -->
Status: done (server, screen and e2e)
Actor: owner, administrator, assistant, API
Screen: Website
Steps:
1. Tap **Publish**: anything unsaved is saved first.
2. «Publish your website?» says «Whoever opens your-business.erplora.com will see this version, with your catalog as it is now.»; tap
   **Publish** (cancelled, nothing is published).
3. On top it reads «Your website is online at …» with the address.
In: the draft as it is now.
Out: what is published = the draft (design, colours, content and the catalog's copy), one version more and the page
online; changing the draft afterwards does not touch what is published, and «You have changes that are not published
yet.» says so. Notice `website.site.published` (with the version).
If it fails: «The website could not be published» and what is published stays as it was.
Involved: WEBSITE-F05, WEBSITE-F10, WEBSITE-F12

### WEBSITE-F08 Take the page offline
<!-- from WORKBOOK.md sha256:3084c9f65fc2 -->
Status: done (server, screen and e2e)
Actor: owner, administrator, assistant, API
Screen: Website
Steps:
1. With the page online, tap **Take offline**.
2. «Take your website offline?» warns that the address will go back to the team's sign-in page and that nothing is
   lost; tap **Take offline**.
3. On top it reads «Your website is offline. Publish it to put it back online.».
In: nothing: it is the business's page online.
Out: the address goes back to the team's sign-in; nothing is lost and publishing again goes on with the next version.
Notice `website.site.unpublished`. Already offline, it does nothing (nor announces).
If it fails: «The website could not be taken offline» and the page stays online.
Involved: WEBSITE-F07, WEBSITE-F10

### WEBSITE-F09 Share the address and the QR
<!-- from WORKBOOK.md sha256:bf41e83ba897 -->
Status: done (server, screen and e2e)
Actor: owner, administrator, manager, API
Screen: Share and QR
Steps:
1. In **Website**, tap **Share and QR** (the QR icon): the window of a QR's card opens with the card «Scan to
   visit our website», its QR and «Website».
2. **Download PDF** downloads the card («Website QR code.pdf»), **Print on A4** prints it on the device's printer and
   **Print on the receipt printer** sends it to the business's receipt printer. **Copy link** copies the address («Link
   copied»); **PNG** gets the QR to print it and **SVG** to enlarge it without losing quality.
3. If the draft shows the catalog, next to **Share and QR** is **Catalog QR**, which opens the same window with the card
   «Scan to see our catalog», its QR and «Catalog», and the same buttons: it is the QR to print and leave on the tables.
4. The X or tapping outside goes back to the editor.
In: nothing: the address is the business's.
Out: the business's public address, its own on erplora.com as the browser sees it, and its QR's card, printed or as a
PDF, or its image («website-qr-<business>.png» or «.svg»); with the catalog on show, the catalog's too, the same address
ending in `#catalog`, which opens the page right at it (on the business's own domain too, with its address), with its
card («Catalog QR code.pdf») and its image («website-catalog-qr-<business>.png»). With the catalog hidden, without a
source or with its app off, **Catalog QR** does not show. While the page is not online, the status at the top says so:
the address still leads to the team's sign-in.
If it fails: if it cannot be copied, «The link could not be copied.»; if the QR does not come, «The QR could not be
downloaded.»; what fails when printing or downloading the PDF, the window says with its reason.
Involved: WEBSITE-F05, WEBSITE-F07, WEBSITE-F10, BASE-F112 (inside the app), BASE-F141

### WEBSITE-F10 Visit the public page
<!-- from WORKBOOK.md sha256:100ddc12d2d7 -->
Status: done (server, public page and e2e)
Actor: anyone, without an account
Screen: The public page
Steps:
1. Open the business's address (your-business on erplora.com) on a phone, a tablet or a computer, or scan the
   catalog's QR on the table, which opens the page right at the catalog.
2. The published page shows in the browser's language (English or Spanish; in Spanish when it asks for neither, as a
   search engine does), with what the owner wrote as written; in the catalog, each product with its photo, its
   description and its allergens in that language.
3. **Log in** leads to ERPlora's sign-in and, once signed in, to the app; with a session open, the address opens the
   app as always.
4. If the business has turned on the chat's button in the Chat settings (it starts off) and has the chat open, the
   round chat button at the bottom right opens the chat page in a window over the website, a single card with its
   palette, its background, its letters and its rounded corners, and «Chat», in the bar and in the footer, opens the
   same window; on closing it, with its button or with **Esc**, the visitor is at the same place on the page. The chat
   loads when coming near the button or «Chat»; a visit that does not come near does not load it.
5. If Menus and combos has a menu published, the bar and the footer lead with «Our menus», which opens the
   business's menus' page in the website's look: its design, its palette, its background and its letters, and its bar
   and its footer, with the same links and "Log in".
6. If Online booking takes bookings (its booking page is on), **Book** goes in the bar, after «Our menus», and is the
   header's first button, ahead of «Chat on WhatsApp» (or «Contact us») and «Find us»; both open the business's booking
   page.
In: the business's address.
Out: the published page, with its own security policy (no user scripts: only the page's bundle), without cookies and
kept a minute by the browser; the tab shows the logo or the name's initial. The top bar spreads its links out on a
computer and folds them into its menu on a phone or on a tablet held upright, never splitting a word that fits on its
line; a link of the bar to a section leaves its heading just under the bar, also with the menu open on a phone. The
name in the
bar, in the header without a title, in the footer and in the tab is the one the owner wrote or, if empty, the
business's in **Settings › Business**, and a change of that name on erplora.com shows on the next visit. The page
tells search engines which is its
main address: the business's own domain if it opens there (BASE-F110), also from this address, which does not redirect
because it is still the team's way in; without an own domain, this one. The chat button shows or goes at most a
minute after its switch is turned on or off, or the Chat is opened or closed; «Our menus», at most a minute after
the first menu is published or the last one taken off, and **Book**, at most a minute after the booking page is turned
on or off (plus the minute the browser may keep the page).
If it fails: not published, taken offline or with the app off, the address leads to the team's sign-in; whoever
makes more than 60 reads a minute from one connection waits a moment. On the business's own domain it is the
same page: **Log in**, the chat button and «Chat» (there without a window: they lead to the chat page, with the
website's look), «Our menus» and
**Book** lead to its address on erplora.com and, with no page to
show, the domain says there is nothing there. With the Chat off, without it or if it does not answer, the page comes
without the button or «Chat», and with Menus and combos off or no menu published, without «Our menus»; with Online booking off or
its booking page off, without **Book**: never with an error.
Involved: WEBSITE-F07, WEBSITE-F08, WEBSITE-F05, WEBSITE-F11, WEBSITE-F12, WEBSITE-F13, BASE-F110, HUBS-F17, CHAT-F05,
COMBO-F16, COMBO-F17, ONLINE_BOOKING-F01, ONLINE_BOOKING-F07, CHAT-F20

### WEBSITE-F11 Show a photo gallery
<!-- from WORKBOOK.md sha256:a2cf25adf8c6 -->
Status: done (server, screen and e2e)
Actor: owner, administrator, assistant (ordering or removing photos already uploaded, which it tells apart by the
name of the file each was uploaded with: «put the beer one first»), API
Screen: Website
Steps:
1. Unfold **Gallery** and tap **Add a photo** (one by one, up to 12; «3 of 12 photos» says how many there are).
2. **Move up** or **Move down** change their order and **Remove** takes one out; with 12, «The gallery is full (12
   photos): remove one to add another.».
3. It saves by itself, like the rest of the draft, and shows once published.
In: the uploaded photos (WEBSITE-F04), in their order.
Out: on the page, a grid of square photos in that order (2, 3 or 4 a row by screen), served from the business's
address and kept a year by the browser; each one opens whole in another tab. Without photos, or with the gallery
hidden, there is no section (nor a link in the menu). Notice `website.site.updated`.
If it fails: more than 12 photos are not saved; a photo that is no upload of this business: «This image was not
uploaded to this business's website: upload it again.» under the gallery.
Involved: WEBSITE-F04, WEBSITE-F10

### WEBSITE-F12 Show the Google reviews
<!-- from WORKBOOK.md sha256:368d36d01921 -->
Status: done (server, screen and e2e)
Actor: owner, administrator, assistant (the link), API
Screen: Website
Steps:
1. On Google Maps, open the business's listing, tap **Share** and copy its link (or its Place ID).
2. Unfold **Google reviews** and paste it in **Google Maps link or Place ID**; it saves by itself.
3. The note below says how they stand: «Google will be asked for this place once it is saved.» (not saved), «Your
   reviews will show here and on your page once Google answers for this place.» (no answer yet) or «Rating 4.7 out of
   5 · reviews on Google: 128» (ready).
In: the link of Google Maps' address bar, the one of its **Share** button, one that carries the Place ID, or the
Place ID alone (it starts with ChIJ).
Out: ERPlora asks Google from its server, never the visitor's browser: on saving a new link, on publishing and on
painting the page when nothing is kept; a link by name is searched with that name and the **Location** address. The
answer holds a day and the last good one is kept 30 days, so if Google fails it still shows. On the page: the rating
with its stars, «128 reviews on Google», **See on Google**, **Write a review** and up to five reviews (the most
relevant, as Google orders them). Without a link, hidden or with nothing from Google, there is no section; the preview
says where they will be. Notice `website.site.updated`.
If it fails: a link that is not of Google Maps nor a Place ID is not saved: «Paste the link of your business on
Google Maps, or its Place ID.». If Google does not answer (5 seconds at most), refuses the key or does not find the
place: «Google did not answer for this place. Check the link: it will be tried again in a few minutes.», and it is
tried again after 10 minutes; without Google's key on the server: «Google reviews are not available yet: your link is
kept and they will show as soon as they are.».
Involved: WEBSITE-F01, WEBSITE-F07, WEBSITE-F10

### WEBSITE-F13 Read the dishes in the visitor's language
<!-- from WORKBOOK.md sha256:adeb222877f5 -->
Status: not done — the catalog shows the products as they were written (hub#2312)
Actor: anyone, without an account
Screen: The public page
Steps:
1. A customer with their browser in English opens the page of a Spanish restaurant (WEBSITE-F10).
2. In the catalog, each product the business translated (INVENTORY-F38) shows with its name and its description in
   English, and each translated category, with its name in English in its pill and in its heading. What is not
   translated shows as it was written.
3. With the browser in the business's language, the products show as they were written. With the browser in a language
   the Hub does not speak (German, French), the page shows in Spanish, as for a search engine, and the products as
   they were written.
In: the published catalog, refreshed when the page opens, and the translations from Inventory.
Out: the catalog in the language the page already shows in (the browser's, English or Spanish), with the photo, the
allergens and the prices as always. A new or changed translation shows on the next visit, like any change of the
product, without publishing again. The services (Services) show as they were written.
If it fails: without a translation, the text that was written, never a gap nor an error.
Involved: INVENTORY-F38, WEBSITE-F05, WEBSITE-F10, ONLINE_ORDER-F18

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:6a3f8d6826bc -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the session of whoever
speaks) and the API, with the same rules and the same permissions.

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:f7f37f407d07 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The draft, its publication status and the public address (can be followed live) | view | F01–F03, F07, F08, F11, F12 | `website.site.get` |
| The draft painted as the public page (HTML, for the preview) | manage | F06 | `website.site.preview` |
| The categories of Inventory or Services to choose from | manage | F05 | `website.catalog.categories` |
| An uploaded image by the name of its file: what the assistant's card reads to name it (BASE-F97) | view | F04, F11 | `website.image.get` |
| A category of Inventory or Services by its name: what the assistant's card reads to name it (BASE-F97) | manage | F05 | `website.category.get` |
| The QR of the public address or of the catalog (`target`: `page` or `catalog`, the same address with `#catalog`), in PNG or SVG | view | F09 | `website.qr.get` |
| The card of the QR of the public address or of the catalog (`target`), of which the window of a QR's card makes its page, its PDF and what it sends to the receipt printer; no assistant tool and no route of its own | view | F09 | `website.qr.cards` |
| What is published, without the hidden sections (no session) | anyone | F10 | `website.public.site` |
| The published catalog, read at that moment: each product with its photo, its description and its allergens, and the prices and the allergens' names in the asker's language and in the business's currency (no session) | anyone | F05, F10 | `website.public.catalog` |
| The Google reviews kept for the published site, with their texts in the asker's language (no session; never asks Google) | anyone | F10, F12 | `website.public.reviews` |

The three public ones answer only with the page online (otherwise, 404 `website.not_published`) and count each visitor:
60 reads a minute per address, then 429 `base.rate_limited`. The public catalog is kept for a minute.

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:fd5b82001640 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Saves the draft (template, palette and background, content) | manage | F01–F03, F05, F11, F12 | `website.site.save` |
| Publishes the draft with the catalog's copy | manage | F07 | `website.site.publish` |
| Takes the page offline | manage | F08 | `website.site.unpublish` |
| Uploads an image (base64, up to 5 MB) | manage | F04 | `website.image.upload` |

### Assistant
<!-- from WORKBOOK.md sha256:453d7302beb1 -->
The assistant (by voice or by text) uses, with the session and permissions of whoever speaks, `website.site.get`,
`website.site.save`, `website.site.publish`, `website.site.unpublish` and `website.catalog.categories`. Every field of
the draft carries its description (name, tagline, about text, gallery, Google reviews link, contact, opening hours,
location, template, palette and background), and the save's description tells it the draft is sent whole: it reads it
first with `website.site.get`, changes only what was asked and sends it back. Example: «Put on the website the opening hours Monday to Friday from 9
to 8 pm» → it reads the draft, puts the five days with the interval `09:00`–`20:00` in `contact.hours` (leaving the
rest as it was) and calls `website.site.save`; if she adds «and publish it», `website.site.publish`. In what it reads,
every image (the logo, the cover, the photo of About us and each photo of the gallery) carries in `name` the name of
the file it was uploaded with, or its format and size if it was uploaded before that name was kept: «En la galería de
la web, pon la foto de la caña la primera» → it reads the draft, finds the photo whose file says «caña»
(`cerveza_cana.jpg`) and sends it back first in `gallery.images`. The server writes that name on every read and never
keeps it: what is sent in `name` is no change. Not assistant tools, on purpose: the preview (`website.site.preview`, an HTML page), the image upload (`website.image.upload`, a
file in base64 up to 5 MB), the QR (`website.qr.get`, an image in base64) and its card (`website.qr.cards`, the source
of the common QR window), which are used from the screen, nor the
visitors' three public reads (`website.public.*`), nor the two with which its card names an image or a category
(`website.image.get` and `website.category.get`).

Before saving, the assistant asks for confirmation with its card (BASE-F97), which sums up what changes in the
editor's words, never dumping the whole website or its codes: the design («Modern»), the theme (the «Forest» palette,
custom colours if any and the «Dark» background), each section hidden or shown again («Gallery: hidden») and, by their
names, the other sections whose content changes, each with the data that change in it, by the label the editor gives
them («Content: Header (Title), Contact (Phone, Opening hours)»; a social network by its name and each line of the
address by its own: «Location (Address line 2)»), so a tagline put as the title shows before it is saved. A photo the
assistant sends by its id alone, without the address the server writes when saving, is no change: putting the reviews
on a website with a cover and a gallery says «Content: Google reviews (Google Maps link or Place ID)», without the
header or the gallery. If the draft does not change, it says «No changes».

### What it announces
<!-- from WORKBOOK.md sha256:13f8bc9a7443 -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| Draft saved | Saving with some change | `id` | `website.site.updated` |
| Page published | Publishing | `id`, `version` | `website.site.published` |
| Page taken offline | Taking an online page offline | `id`, `version` | `website.site.unpublished` |
| Image uploaded | Uploading an image | `id` | `website.image.uploaded` |

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:544bde7a4308 -->
- It reacts to no notice of other apps and requires none (`requires = []`).
- **Inventory** and **Services**, only if they are on in the business: the catalog reads them by the name of their
  queries (`inventory.product.list_for_sale` with `show_on_website=true`, `inventory.category.list`,
  `inventory.product_category.list`,
  `service.service.list_for_sale`, `service.category.list`; INVENTORY-F27 and SERVICE-F10), with a context that can
  only read them; with the app off or without it, the catalog comes out empty, never an error, and the editor says
  so. Each item is put together by `base/public_catalog.py` (`product_item`, `service_item`), which WhatsApp reads too: of the product, its `description`,
  its `image_url` and the codes of its `allergens`, which the published copy keeps as they are; `render.catalog_view`
  writes `allergens_label` when painting («Allergens: Gluten, Milk», with the names of `base.allergens` in the visitor's
  language). A copy published before the photos is painted without them until the next live read. A product's own photo
  is served to anyone by `/p/media/` (Inventory's `public_media`).
- **Chat**, only if it is on in the business: the public page asks it by the name of its query `chat.public.page`
  (CHAT-F05), with a context that can only read it (`chat.public`), whether it wants its button (`website_button`: the
  chat open to customers in its settings, `is_open`, and the button's switch on, which starts off), and keeps the
  answer a minute
  (`chat_button`), so a visit served from the kept page opens no transaction. With the Chat off, without it or if it does not answer, there is no button, never an error. On
  the business's address the button opens `/chat` in a window over the website, an `iframe` of the same host that
  Chat's door lets frame it (CHAT-F20), and «Chat», in the bar and in the footer (`_chat_link.html`), opens the same
  window; on its own domain, where that page belongs to another site, the button and «Chat» are links to the same page
  on its address on erplora.com, `https://<business>.erplora.com/chat`.
- **Online booking**, only if it is on in the business: the public page asks it by the name of its query
  `online_booking.public.page` (ONLINE_BOOKING-F01), with a context that can only read it (`online_booking.public`), and
  keeps the answer a minute (`booking_link`); with the booking page off the query says it does not exist
  (`online_booking.page_disabled`). With Online booking off, without it or with its page off, there is no **Book**,
  never an error. It leads to `/p/<slug>/book` on the business's address and, on its own domain, to the same page on
  its address on erplora.com.
- From the platform: the hub's registry (its id, for the file store; `base.operations.hub_id`), the store
  `storages["hub_files"]` and the `/p/media/…` view (`base.storage`, `base.media`), the per-visitor limit
  (`base.throttle`) and the `/` entry (`base.public_home`, which calls the app's provider).
- From outside: **Google's Places API (New)**, with the platform's key (`GOOGLE_PLACES_API_KEY`), from the server only:
  Text Search (the id only: Google does not bill it) and Place Details with reviews (billed by Google as «Place
  Details Enterprise + Atmosphere»: 1000 a month free and then about $25 per 1000; with the one-day cache, about 30 a
  month per business with reviews).

### Who can do what
<!-- from WORKBOOK.md sha256:17640f8bbb2d -->

| Permission | Owner | Admin | Manager | Employee | Service |
|---|---|---|---|---|---|
| See the status, share the address and the QR | yes | yes | yes | no | `website.view` |
| Change, upload images, preview, publish and take offline | yes | yes | no | no | `website.manage` |
