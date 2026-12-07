"""The page's top bar shows the business's logo (Settings › Business), no longer one of its own.

The bar's own logo leaves the draft's and the publication's content: the draft's goes to ``Site.former_logo`` and the
publication's to ``former_logo`` of ``published_content``, where the page still shows it while the business has no
logo. A business that already has its own logo has shown the business's since it uploaded it, so the site keeps none:
its logo of before is dropped, as any later upload makes it drop (``website.site.forget_former_logo``). Going back
puts each logo where it was, except those dropped ones, which are not there any more. The column has its default in
the database, so the code of before, which does not know it, still inserts its site while the deploy migrates.
"""

from django.db import migrations, models


def _without_logo(content: dict) -> dict | None:
    """The logo the bar of ``content`` names, taken out of it; ``None`` for none."""
    topbar = content.get("topbar")
    return topbar.pop("logo", None) if isinstance(topbar, dict) else None


def _with_logo(content: dict, logo: dict | None) -> None:
    topbar = content.get("topbar")
    if isinstance(topbar, dict):
        topbar["logo"] = logo or None


def keep_the_logo_apart(apps, schema_editor):
    keeps = not apps.get_model("base", "BusinessLogo").objects.using(schema_editor.connection.alias).exclude(name="").exists()
    for site in apps.get_model("website", "Site").objects.using(schema_editor.connection.alias):
        drafted = _without_logo(site.content) or {}
        site.former_logo = drafted if keeps else {}
        publication = site.published_content
        if isinstance(publication.get("content"), dict):
            shown = _without_logo(publication["content"])
            if shown and keeps:
                publication["former_logo"] = shown
        site.save(update_fields=["content", "former_logo", "published_content"])


def put_the_logo_back(apps, schema_editor):
    for site in apps.get_model("website", "Site").objects.using(schema_editor.connection.alias):
        _with_logo(site.content, site.former_logo)
        publication = site.published_content
        if isinstance(publication.get("content"), dict):
            _with_logo(publication["content"], publication.pop("former_logo", None))
        site.save(update_fields=["content", "published_content"])


class Migration(migrations.Migration):
    dependencies = [
        ("website", "0006_one_site_per_database"),
        ("base", "0037_business_logo"),
    ]

    operations = [
        migrations.AddField(
            model_name="site",
            name="former_logo",
            field=models.JSONField(blank=True, db_default={}, default=dict, verbose_name="former logo"),
        ),
        migrations.RunPython(keep_the_logo_apart, put_the_logo_back),
    ]
