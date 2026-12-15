// The DataTables of the Hub that offer no «Download» because they are no list of the business's records, by file (from
// the Hub's root), each with why. Closed: a table leaves it when it gets its list query, and one comes in only with its
// reason.
const SETTING = 'a setting: a few rows that are configured there, not records of the business to take away.';
const IN_A_RECORD = 'a table inside a record, whose rows download from their own list.';

export const UNDOWNLOADED_TABLES: Readonly<Record<string, string>> = {
  // Settings.
  'base/frontend/components/ApiKeysPanel.vue': `The business's API keys, ${SETTING}`,
  'base/frontend/pages/AppsPage.vue': `The catalogue of the Hub's apps, where each is turned on or off, ${SETTING}`,
  'apps/cash_register/frontend/components/RegistersCard.vue': `The cash registers in Settings, ${SETTING}`,
  'apps/email_inbox/frontend/components/AccountSettings.vue': `The connected mail accounts, ${SETTING}`,
  'apps/whatsapp_inbox/frontend/components/ChannelSettings.vue': `The WhatsApp channel and its templates, ${SETTING}`,
  'apps/invoice/frontend/pages/SeriesPage.vue': `The invoice series, how documents are numbered, ${SETTING}`,
  'apps/kitchen/frontend/pages/StationsPage.vue': `The kitchen stations and where each ticket goes, ${SETTING}`,
  'apps/printing/frontend/pages/PrintersPage.vue': `The printers, ${SETTING}`,
  'apps/printing/frontend/pages/DevicesPage.vue': `The devices that print, ${SETTING}`,
  'apps/online_order/frontend/components/DeliveryZones.vue': `The delivery zones of online orders, ${SETTING}`,
  'apps/reservation/frontend/components/TimeSlotsTable.vue': `The time slots of bookings, ${SETTING}`,
  'apps/reservation/frontend/components/BlockedDatesTable.vue': `The blocked dates of bookings, ${SETTING}`,
  'apps/reservation/frontend/components/OccupancyTable.vue':
    "The occupancy of a day's time slots of bookings, a summary of that day, not records of the business to take away.",
  'apps/schedule/frontend/pages/HoursPage.vue': `The weekly opening hours, ${SETTING}`,
  'apps/schedule/frontend/components/SpecialDaysList.vue': `The special days of the opening hours, ${SETTING}`,
  'apps/schedule/frontend/components/OverridesList.vue': `The changes to the opening hours, ${SETTING}`,
  'apps/tip/frontend/components/SplitRules.vue': `The rules tips are shared out by, ${SETTING}`,
  // Tables inside a record.
  'apps/cash_register/frontend/components/SessionLines.vue': `The cash movements of a till session, ${IN_A_RECORD}`,
  'apps/customer/frontend/components/LinkedOrders.vue': `The orders linked to a customer, ${IN_A_RECORD}`,
  'apps/customer/frontend/components/PurchaseHistory.vue': `The purchases of a customer, ${IN_A_RECORD}`,
  'apps/modifier/frontend/components/GroupSheet.vue': `The options and links of a modifier group, ${IN_A_RECORD}`,
  'apps/pricing/frontend/pages/ListDetailPage.vue': `The prices of a price list, ${IN_A_RECORD}`,
  'apps/service/frontend/components/GrantsSheet.vue': `What a voucher grants, ${IN_A_RECORD}`,
  'apps/service/frontend/components/MovementsSheet.vue': `The movements of a voucher, ${IN_A_RECORD}`,
  'apps/service/frontend/components/OrphansSheet.vue': `The vouchers sold without a customer, ${IN_A_RECORD}`,
  'apps/staff/frontend/components/MemberSchedules.vue': `The schedules of one person, ${IN_A_RECORD}`,
  'apps/task/frontend/components/ProjectSheet.vue': `The tasks of a project, ${IN_A_RECORD}`,
  // Work queues: rows leave them as they are dealt with, and what is done downloads from its own list.
  'apps/online_order/frontend/pages/OrdersPage.vue':
    'The online orders waiting to be accepted or rejected, a queue that empties; accepted ones download from Sales.',
  'apps/verifactu/frontend/pages/ContingencyPage.vue':
    'The queue of records waiting to reach the tax agency; the records themselves download from Records.',
  'apps/task/frontend/pages/TasksPage.vue':
    '«My tasks», the open work of one person, which keeps what they complete in place; tasks download from «All».',
  // Summaries and reports: no list of records.
  'base/frontend/components/HomeActivity.vue': "The Home's last sales, a summary; the sales download from Sales.",
  'base/frontend/components/data/TemplateCatalog.vue': 'The catalogue of data templates a business can load, not its records.',
  'apps/inventory/frontend/pages/DashboardPage.vue': "The low stock on Inventory's panel, a summary; products download from Products.",
  'apps/staff/frontend/pages/CommissionsPage.vue': 'The commissions of a period, a report worked out from sales, not a list of records.',
  'apps/tip/frontend/components/SplitPreview.vue': 'The preview of a tip split before it is confirmed, not records yet.',
  'apps/tip/frontend/pages/ReportPage.vue': 'The tips report of a period, worked out from the tips; it keeps its own export.',
  'apps/online_order/frontend/pages/QrCodesPage.vue': 'The ordering QR codes, whose output is their printable sheet.',
  'apps/sales_order/frontend/components/CustomerPicker.vue':
    'The customers to take an order for, the first step of a new order; customers download from Customers.',
  // Waiting for its screen to change.
  'apps/combo/frontend/pages/MenusPage.vue':
    'Menus and combos: its screen changes first with the menu of the day, and its list gets its query after that.',
};
