"""What a sheet or a window of Sales adds, sent again by the same attempt, answers what the first added and writes
nothing more: a dish with its options (SALE-F11), an open price (SALE-F09), a service at the amount typed, a new section
of the open price (SALE-F35) and a new quick note (SALE-F36)."""

from apps.sale.tests.test_services_line_attempts import KEY, _dish, _open_price, _service, open_check
from apps.sale.tests.test_services_settings_attempts import KEY as SETTING_KEY
from apps.sale.tests.test_services_settings_attempts import WINDOWS
from base.tenancy.tests.business import HUB_DB
from base.tests.sent_twice import sent_twice

pytestmark = HUB_DB


def test_a_dish_with_its_options_sent_again_writes_nothing_more(product):
    sheet, order_id = _dish(product), open_check()
    sent_twice("sale.order.add_line", lambda **key: sheet.add(order_id, **key), KEY)


def test_an_open_price_sent_again_writes_nothing_more(product):
    sheet, order_id = _open_price(product), open_check()
    sent_twice("sale.order.add_open_line", lambda **key: sheet.add(order_id, **key), KEY)


def test_a_service_at_the_amount_typed_sent_again_writes_nothing_more(product):
    sheet, order_id = _service(product), open_check()
    sent_twice("sale.order.add_service_line", lambda **key: sheet.add(order_id, **key), KEY)


def test_a_new_section_sent_again_writes_nothing_more():
    first, again = sent_twice("sale.department.create", WINDOWS["a new section"].create, SETTING_KEY)
    assert again == first


def test_a_new_quick_note_sent_again_writes_nothing_more():
    first, again = sent_twice("sale.quick_note.create", WINDOWS["a new quick note"].create, SETTING_KEY)
    assert again == first
