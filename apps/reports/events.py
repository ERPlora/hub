"""Events of Reports (``<app>.<entity>.<fact>``): recorded by its services, cited by live.py. It reacts to no event of
another app."""

REPORT_CREATED = "reports.report.created"
REPORT_UPDATED = "reports.report.updated"
REPORT_DELETED = "reports.report.deleted"
BLOCK_CALCULATED = "reports.block.calculated"
BLOCK_CREATED = "reports.block.created"
BLOCK_UPDATED = "reports.block.updated"
BLOCK_DELETED = "reports.block.deleted"

ALL = [REPORT_CREATED, REPORT_UPDATED, REPORT_DELETED, BLOCK_CALCULATED, BLOCK_CREATED, BLOCK_UPDATED, BLOCK_DELETED]
