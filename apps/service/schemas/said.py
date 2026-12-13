"""Schemas of the reads that find what a write of Services takes by the words a person said, each with the names that
write gives its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import model_validator

from apps.service.schemas.catalog import MAX_BULK, ServiceIn
from apps.service.schemas.fields import SAY_WHICH_PACKAGE, In, Said, _named
from apps.service.schemas.packages import MAX_LINES, PackageLineIn


class ServiceSaidIn(In):
    service_id: UUID | None = Field(None, description="The service's id.")
    service: Said | None = Field(None, description="The service's name, when its id is not known.")


class CategorySaidIn(In):
    category_id: UUID | None = Field(None, description="The category's id.")
    category: Said | None = Field(None, description="The category's name, when its id is not known.")


class ParentSaidIn(In):
    parent_id: UUID | None = Field(None, description="The id of the category it goes inside.")
    parent: Said | None = Field(None, description="The name of the category it goes inside.")


class MemberSaidIn(In):
    member_id: UUID | None = Field(None, description="The professional's id (Staff).")
    member: Said | None = Field(None, description="The professional's name, when their id is not known.")


class PackageSaidIn(In):
    package_id: UUID | None = Field(None, description="The package's id.")
    package: Said | None = Field(None, description="The package's name, when its id is not known.")

    @model_validator(mode="after")
    def _said(self):
        _named(self.package_id, self.package, SAY_WHICH_PACKAGE)
        return self


class CustomerSaidIn(In):
    customer_id: UUID | None = Field(None, description="The customer's id (Customers).")
    customer: Said | None = Field(None, description="The customer's name, phone or email, when the id is not known.")


class PackageServicesIn(In):
    items: list[PackageLineIn] = Field(
        max_length=MAX_LINES, description="The lines of a new voucher: the services it covers."
    )


class ServicesCategoriesIn(In):
    services: list[ServiceIn] = Field(
        max_length=MAX_BULK, description="Several new services, each with the category it goes in, if any."
    )


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name as the screens show it; empty when nothing was said.")


class FoundAllOut(Schema):
    ids: list[UUID | None] = Field(
        description="The id of what each line names, in their order; none for a line that names nothing."
    )
    names: list[str] = Field(description="Their names, in the same order; empty for a line that names nothing.")
