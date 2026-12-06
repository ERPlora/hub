"""A row of the AEAT's last photo reads as its invoice."""



from apps.verifactu.models.aeat_records import AeatRecord
from apps.verifactu.tests.conftest import HUB_DB

pytestmark = HUB_DB


def test_an_aeat_snapshot_row_reads_as_its_invoice():
    row = AeatRecord.objects.create(
        issuer_nif="B12345674",
        environment="testing",
        invoice_number="T-1",
        fingerprint="A" * 64,
        state="Correcto",
    )
    assert str(row) == "T-1 (B12345674)"
