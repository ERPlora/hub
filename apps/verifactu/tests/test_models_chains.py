"""One chain head and one send control per issuer and environment."""


import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.verifactu.models.chains import Chain, SendControl
from apps.verifactu.tests.conftest import HUB_DB

pytestmark = HUB_DB


def test_one_chain_head_and_one_send_control_per_issuer_and_environment():
    Chain.objects.create(issuer_nif="B12345674", environment="testing")
    Chain.objects.create(issuer_nif="B12345674", environment="production")
    SendControl.objects.create(issuer_nif="B12345674", environment="testing")
    with pytest.raises(IntegrityError), atomic():
        Chain.objects.create(issuer_nif="B12345674", environment="testing")
    with pytest.raises(IntegrityError), atomic():
        SendControl.objects.create(issuer_nif="B12345674", environment="testing")
