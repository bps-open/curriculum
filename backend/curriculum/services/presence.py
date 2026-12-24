"""Who has an entity open in the editor right now; nothing here is stored for long."""

import time

from django.core.cache import cache

# The editor reports every 5 seconds, so a few lost reports do not hide anyone.
TIMEOUT = 20


def active_people(key, now):
    return {
        pk: person for pk, person in (cache.get(key) or {}).items() if person["at"] > now - TIMEOUT
    }


def other_editors(people, user):
    return sorted(
        (
            {"name": person["name"], "dirty": person["dirty"]}
            for pk, person in people.items()
            if pk != user.pk
        ),
        key=lambda person: person["name"],
    )


def current_editors(entity_id, user):
    key = f"curriculum-editing:{entity_id}"
    return other_editors(active_people(key, time.time()), user)


def report(entity_id, user, dirty):
    """Record that `user` has the entity open and return the other editors."""
    key = f"curriculum-editing:{entity_id}"
    now = time.time()
    # shortcut: two reports in the same instant can drop one person until their
    # next report; use one key per person if the list ever decides anything.
    people = active_people(key, now)
    people[user.pk] = {
        "name": user.get_full_name() or user.get_username(),
        "dirty": dirty,
        "at": now,
    }
    cache.set(key, people, TIMEOUT)
    return other_editors(people, user)
