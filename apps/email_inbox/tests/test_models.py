"""The models package registers every model of the email inbox with Django and names each one, so the rest of the app
imports them from one place."""

from django.apps import apps

from apps.email_inbox import models


def test_every_model_of_the_app_is_registered_and_named_by_the_package():
    registered = {model.__name__ for model in apps.get_app_config("email_inbox").get_models()}
    assert registered == {
        "Account",
        "AccountAccess",
        "Conversation",
        "Draft",
        "Folder",
        "Message",
        "Note",
        "OutgoingFile",
        "SenderRule",
    }
    assert registered <= set(models.__all__)
