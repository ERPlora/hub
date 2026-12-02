"""``POST /internal/support/message``: erplora.com tells a business that ERPlora's support answered one of its people,
signed as the rest of ``/internal`` (``base.internal``). It runs ``base.support.receive`` on the business the body names
(``base.internal_business``): 200 ``{created}``, the same answer told again being ``created: false``; 404
``support.unknown_person`` when the account is nobody's in that business.
"""

from django.http import HttpRequest, HttpResponse
from django.views.decorators.http import require_http_methods

from base.internal import internal_view
from base.internal_business import business_call


@internal_view
@require_http_methods(["POST"])
def support_message(request: HttpRequest) -> HttpResponse:
    return business_call(request, "base.support.receive")
