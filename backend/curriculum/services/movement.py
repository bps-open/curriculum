"""Place the imported movement source under the existing Wellbeing pillar."""

import re
from copy import deepcopy

from django.core.exceptions import ValidationError

WELLBEING_CODE = "BPS-JOLLET"
MOVEMENT_CODE = "BPS-MOZGAS"
PILLAR_ID = "mozgas-es-test"
SUPERSEDED_KEY = "x-supersededBy"
TARGET = {"curriculum": WELLBEING_CODE, "strand": PILLAR_ID}


def superseded_target(curriculum):
    """Return a checked public replacement target from stored root extensions."""
    value = (curriculum.extensions or {}).get(SUPERSEDED_KEY)
    if not isinstance(value, dict):
        return None
    code, strand = value.get("curriculum"), value.get("strand")
    if not isinstance(code, str) or not isinstance(strand, str):
        return None
    if not re.fullmatch(r"[A-Z0-9-]+", code) or not re.fullmatch(
        r"[a-z0-9]+(?:-[a-z0-9]+)*", strand
    ):
        return None
    return {"curriculum": code, "strand": strand}


def merged_documents(wellbeing, movement):
    """Return validated-candidate documents without altering the source inputs."""
    if wellbeing["curriculum"]["id"] != WELLBEING_CODE:
        raise ValidationError("Expected BPS-JOLLET as the target curriculum.")
    if movement["curriculum"]["id"] != MOVEMENT_CODE:
        raise ValidationError("Expected BPS-MOZGAS as the source curriculum.")

    target = deepcopy(wellbeing)
    source = deepcopy(movement)
    if source["curriculum"].get(SUPERSEDED_KEY):
        raise ValidationError("Movement has already been superseded.")

    pillar = next(
        (
            entity
            for entity in target["entities"]
            if entity["type"] == "strand" and entity["id"] == PILLAR_ID
        ),
        None,
    )
    if pillar is None or PILLAR_ID not in target["curriculum"].get("strands", []):
        raise ValidationError("The Wellbeing movement pillar is missing.")

    existing = {(entity["type"], entity["id"]) for entity in target["entities"]}
    incoming = {(entity["type"], entity["id"]) for entity in source["entities"]}
    if existing & incoming:
        raise ValidationError("Movement entity identifiers already exist in Wellbeing.")

    strands = list(source["curriculum"].get("strands") or [])
    programmes = list(source["curriculum"].get("programmes") or [])
    tools = [entity["id"] for entity in source["entities"] if entity["type"] == "tool"]
    if set(strands) != {
        entity["id"] for entity in source["entities"] if entity["type"] == "strand"
    }:
        raise ValidationError("Movement strand list differs from its source entities.")
    if set(programmes) != {
        entity["id"] for entity in source["entities"] if entity["type"] == "programme"
    }:
        raise ValidationError("Movement programme list differs from its source entities.")
    if len(strands) != 5 or len(programmes) != 8 or len(tools) != 1:
        raise ValidationError("Unexpected movement source structure.")

    pillar["subStrands"] = [*(pillar.get("subStrands") or []), *strands]
    pillar["status"] = "draft"
    target["curriculum"]["programmes"] = [
        *(target["curriculum"].get("programmes") or []),
        *programmes,
    ]
    for entity in source["entities"]:
        copied = deepcopy(entity)
        copied["visibility"] = "public"
        copied["x-originCurriculum"] = MOVEMENT_CODE
        if copied["type"] == "programme":
            copied["strands"] = [PILLAR_ID]
        target["entities"].append(copied)
        entity["visibility"] = "internal"
    source["curriculum"][SUPERSEDED_KEY] = TARGET
    return target, source
