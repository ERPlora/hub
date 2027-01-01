# The two tables of the cards' custom fields go: 0011 moved their rows to the platform's and took them out of the state,
# and no code names them since. It goes with 0011, so that a business's database holds just the tables of its models.
# Reverting makes them again as they were, empty; 0011's own way back fills them.

from django.db import migrations

DROP = "DROP TABLE customer_customfieldvalue; DROP TABLE customer_customfield;"

CREATE = """
CREATE TABLE customer_customfield (
    id uuid NOT NULL PRIMARY KEY,
    name varchar(100) NOT NULL,
    field_type varchar(16) NOT NULL,
    options jsonb NOT NULL,
    is_required boolean NOT NULL,
    sort_order integer NOT NULL CHECK (sort_order >= 0),
    is_active boolean NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    custom_data jsonb DEFAULT '{}'::jsonb NOT NULL
);
CREATE UNIQUE INDEX customer_field_name_unique ON customer_customfield (lower(name)) WHERE is_active;
CREATE TABLE customer_customfieldvalue (
    id uuid NOT NULL PRIMARY KEY,
    value text NOT NULL,
    customer_id uuid NOT NULL,
    field_id uuid NOT NULL,
    custom_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT customer_field_value_unique UNIQUE (customer_id, field_id)
);
CREATE INDEX customer_customfieldvalue_customer_id_2788c651 ON customer_customfieldvalue (customer_id);
CREATE INDEX customer_customfieldvalue_field_id_aee326d0 ON customer_customfieldvalue (field_id);
"""


class Migration(migrations.Migration):

    dependencies = [
        ("customer", "0011_custom_fields_of_the_platform"),
    ]

    operations = [
        migrations.RunSQL(DROP, CREATE),
    ]
