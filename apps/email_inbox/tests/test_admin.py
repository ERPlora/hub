"""Django admin of the email inbox's accounts, for the platform's staff on hubs.erplora.com/admin: read only, and never
the password, nor its sealed form. An account is connected, corrected and disconnected from the business's Settings."""

import pytest
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.test import RequestFactory

from apps.email_inbox.admin import AccountAccessInline, AccountAdmin, FolderInline
from apps.email_inbox.models import Account
from apps.email_inbox.tests.conftest import HUB_DB, make_account, make_microsoft_account


@pytest.fixture
def superuser(db):
    return get_user_model().objects.create_superuser(username="root", password="pw", email="root@example.com")


def request_by(user):
    request = RequestFactory().get("/admin/")
    request.user = user
    return request


def test_accounts_are_registered_with_who_sees_them_and_their_folders():
    account_admin = admin.site._registry[Account]
    assert isinstance(account_admin, AccountAdmin)
    assert {AccountAccessInline, FolderInline} <= set(account_admin.inlines)


@HUB_DB
def test_accounts_are_read_only(superuser):
    request = request_by(superuser)
    account_admin = admin.site._registry[Account]
    assert account_admin.has_view_permission(request)
    assert not account_admin.has_add_permission(request)
    assert not account_admin.has_change_permission(request)
    assert not account_admin.has_delete_permission(request)


@HUB_DB
def test_the_password_shows_nowhere(superuser):
    account = make_account(password_token="sealed-secret")
    account_admin = admin.site._registry[Account]
    request = request_by(superuser)
    shown = {
        *account_admin.get_fields(request, account),
        *account_admin.get_list_display(request),
        *account_admin.get_search_fields(request),
    }
    assert "password_token" not in shown


@HUB_DB
def test_a_microsoft_account_shows_how_it_is_reached_and_who_signed_in_but_never_its_grant(superuser):
    account = make_microsoft_account("the grant", signed_in_as="ana@salon.example")
    account_admin = admin.site._registry[Account]
    request = request_by(superuser)
    shown = {
        *account_admin.get_fields(request, account),
        *account_admin.get_list_display(request),
        *account_admin.get_search_fields(request),
    }
    assert {"transport", "signed_in_as"} <= shown
    assert "grant_token" not in shown
