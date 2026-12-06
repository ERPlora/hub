from apps.expense.apps import ExpenseConfig


def test_expense_home_panel_owns_its_single_title():
    [widget] = ExpenseConfig.widgets
    assert widget.framed is False
