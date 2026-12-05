"""Ninja routes of Reports: each route calls exactly one operation and holds no logic. Ids travel in the input (query
string on GET, body on POST). Keeping a calculation (``reports.block.record``) has no route."""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.reports import queries
from apps.reports.schemas import (
    BlockChartIn,
    BlockMoveIn,
    BlockRefIn,
    BlockRunIn,
    ReportCreateIn,
    ReportListIn,
    ReportPeriodIn,
    ReportRefIn,
    ReportTitleIn,
    ToolListIn,
)
from apps.reports.services import blocks, reports, runs

router = Router(tags=["reports"])


@bind(router, "reports.report.list", "/reports/reports")
async def report_list(request, params: Query[ReportListIn]):
    return await run_operation(request, queries.report_list, params)


@bind(router, "reports.report.detail", "/reports/reports/detail")
async def report_detail(request, params: Query[ReportRefIn]):
    return await run_operation(request, queries.report_detail, params)


@bind(router, "reports.source.list", "/reports/sources")
async def source_list(request):
    return await run_operation(request, queries.source_list)


@bind(router, "reports.tool.list", "/reports/tools")
async def tool_list(request, params: Query[ToolListIn]):
    return await run_operation(request, queries.tool_list, params)


@bind(router, "reports.report.pdf", "/reports/reports/pdf")
async def report_pdf(request, params: Query[ReportRefIn]):
    return await run_operation(request, queries.report_pdf, params)


@bind(router, "reports.report.excel", "/reports/reports/excel")
async def report_excel(request, params: Query[ReportRefIn]):
    return await run_operation(request, queries.report_excel, params)


@bind(router, "reports.report.notebook", "/reports/reports/notebook")
async def report_notebook(request, params: Query[ReportRefIn]):
    return await run_operation(request, queries.report_notebook, params)


@bind(router, "reports.block.csv", "/reports/blocks/csv")
async def block_csv(request, params: Query[BlockRefIn]):
    return await run_operation(request, queries.block_csv, params)


@bind(router, "reports.block.pinned", "/reports/blocks/pinned")
async def block_pinned(request):
    return await run_operation(request, queries.pinned_blocks)


@bind(router, "reports.report.create", "/reports/reports", status=201)
async def report_create(request, data: ReportCreateIn):
    return await run_operation(request, reports.create_report, data)


@bind(router, "reports.report.save", "/reports/reports/save")
async def report_save(request, data: ReportTitleIn):
    return await run_operation(request, reports.save_report, data)


@bind(router, "reports.report.rename", "/reports/reports/rename")
async def report_rename(request, data: ReportTitleIn):
    return await run_operation(request, reports.rename_report, data)


@bind(router, "reports.report.set_period", "/reports/reports/period")
async def report_period(request, data: ReportPeriodIn):
    return await run_operation(request, reports.set_period, data)


@bind(router, "reports.report.duplicate", "/reports/reports/duplicate", status=201)
async def report_duplicate(request, data: ReportRefIn):
    return await run_operation(request, reports.duplicate_report, data)


@bind(router, "reports.report.delete", "/reports/reports/delete")
async def report_delete(request, data: ReportRefIn):
    return await run_operation(request, reports.delete_report, data)


@bind(router, "reports.block.run", "/reports/blocks/run")
async def block_run(request, data: BlockRunIn):
    return await run_operation(request, runs.run_block, data)


@bind(router, "reports.block.recalculate", "/reports/blocks/recalculate")
async def block_recalculate(request, data: BlockRefIn):
    return await run_operation(request, runs.recalculate_block, data)


@bind(router, "reports.block.set_chart", "/reports/blocks/chart")
async def block_chart(request, data: BlockChartIn):
    return await run_operation(request, blocks.set_chart, data)


@bind(router, "reports.block.duplicate", "/reports/blocks/duplicate", status=201)
async def block_duplicate(request, data: BlockRefIn):
    return await run_operation(request, blocks.duplicate_block, data)


@bind(router, "reports.block.move", "/reports/blocks/move")
async def block_move(request, data: BlockMoveIn):
    return await run_operation(request, blocks.move_block, data)


@bind(router, "reports.block.delete", "/reports/blocks/delete")
async def block_delete(request, data: BlockRefIn):
    return await run_operation(request, blocks.delete_block, data)


@bind(router, "reports.block.pin", "/reports/blocks/pin")
async def block_pin(request, data: BlockRefIn):
    return await run_operation(request, blocks.pin_block, data)


@bind(router, "reports.block.unpin", "/reports/blocks/unpin")
async def block_unpin(request, data: BlockRefIn):
    return await run_operation(request, blocks.unpin_block, data)
