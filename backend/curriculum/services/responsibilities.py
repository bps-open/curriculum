"""Editorial responsibility is work allocation, never authorization."""

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError

from curriculum.models import content as m
from curriculum.permissions import EDITOR_GROUP, READER_GROUP, can_edit


def editor_choices():
    users = (
        get_user_model()
        .objects.filter(is_active=True, groups__name=EDITOR_GROUP)
        .filter(groups__name=READER_GROUP)
        .distinct()
        .order_by("first_name", "last_name", "username")
    )
    return [
        {
            "id": "user-" + str(user.pk),
            "name": user.get_full_name() or user.get_username(),
            "type": "editor",
            "reference": "user-" + str(user.pk),
        }
        for user in users
    ]


def bind_people(cur):
    for person in m.ResponsibilityPerson.objects.filter(responsibility__curriculum=cur):
        token = person.legacy_username
        if not token.startswith("user-") or not token[5:].isdigit():
            continue  # Keep historical names without pretending to authenticate them.
        user = get_user_model().objects.filter(pk=int(token[5:])).first()
        if user is None or not can_edit(user):
            raise ValidationError(
                {"responsibilities": "Csak aktív BPS-kurikulumszerkesztő osztható ki."}
            )
        if person.user_id != user.pk:
            person.user = user
            person.save(update_fields=["user"])


def ancestors(parent, strand):
    result = []
    while strand and strand not in result:
        result.append(strand)
        strand = parent.get(strand)
    return result


def contexts(entities, inherited_years, parent, key):
    entity = entities.get(key, {})
    uses = [entity]
    if entity.get("type") == "lesson":
        uses = [
            e
            for e in entities.values()
            if e["type"] == "unit" and entity["id"] in e.get("lessons", [])
        ] or [entity]
    result = []
    for value in uses:
        strands = value.get("strands", []) or (
            [value["id"]] if value.get("type") == "strand" else []
        )
        years = inherited_years.get(value.get("type", "") + "/" + value.get("id", ""), set())
        for strand in strands:
            result.append((ancestors(parent, strand), years))
    return result


def task_assignees(cur, document, tasks):
    from .reader import memberships

    _, inherited_years = memberships(document)
    entities = {e["type"] + "/" + e["id"]: e for e in document["entities"]}
    parent = {
        child: e["id"]
        for e in document["entities"]
        if e["type"] == "strand"
        for child in e.get("subStrands", [])
    }
    areas = document["curriculum"].get("responsibilities", [])
    people = {
        choice["reference"]: {
            "user_id": int(choice["id"].removeprefix("user-")),
            "name": choice["name"],
        }
        for choice in editor_choices()
    }

    result = {}
    for task in tasks:
        selected, ambiguous = {}, False
        for chain, years in contexts(entities, inherited_years, parent, task.details.get("entity")):
            candidates = []
            for area in areas:
                slug = area["strand"]
                if slug not in chain or (
                    "yearGroups" in area and not set(years).intersection(area["yearGroups"])
                ):
                    continue
                rank = (-chain.index(slug), "yearGroups" in area)
                candidates.append((rank, area))
            if not candidates:
                continue
            best = max(rank for rank, _ in candidates)
            matches = [area for rank, area in candidates if rank == best]
            ambiguous |= len(matches) > 1
            for area in matches:
                for token in area.get("people", []):
                    person = people.get(token, {"user_id": None, "name": token})
                    selected[(person["user_id"], person["name"])] = person
        result[task.pk] = {"assignees": list(selected.values()), "ambiguous": ambiguous}
    return result
