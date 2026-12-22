"""A phone as a person reads it: ``+34600111222`` is written «+34 600 111 222».

For the texts the server writes itself (a notice of the device, the note of a check's line). The screens write theirs with
``base/frontend/lib/phone-display.ts``, and both follow the same cases (``phone-display.cases.json``). What is stored and
what an operation answers stays in E.164.
"""

import re

import phonenumbers

_E164 = re.compile(r"\+\d{8,15}")


def format_phone(phone: str) -> str:
    """``phone`` with its calling code apart and its digits in threes, the last group taking what is left; anything that
    is not a phone in E.164 (a name, a masked number), as it is."""
    if not _E164.fullmatch(phone):
        return phone
    try:
        code = str(phonenumbers.parse(phone).country_code)
    except phonenumbers.NumberParseException:
        return phone
    national = phone[1 + len(code) :]
    groups = []
    while len(national) > 4:
        groups.append(national[:3])
        national = national[3:]
    return " ".join([f"+{code}", *groups, national])
