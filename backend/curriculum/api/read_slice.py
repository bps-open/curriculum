"""Optional field selection and paging for large curriculum reads."""

import json
from collections.abc import Callable, Sequence
from functools import wraps
from typing import Any, TypeVar

from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response


class ReadSliceParameters(serializers.Serializer):
    pointer = serializers.RegexField(
        r"^(?:/(?:[^~/]|~[01])*)*$",
        required=False,
        allow_blank=True,
        max_length=1024,
        trim_whitespace=False,
        help_text="JSON Pointer into the response, for example /data/graph.",
    )
    offset = serializers.IntegerField(
        required=False, min_value=0, help_text="Start at this array item or text character."
    )
    limit = serializers.IntegerField(
        required=False, min_value=1, max_value=20000, help_text="Maximum items or characters."
    )


def wants_slice(query):
    return any(key in query for key in ("pointer", "offset", "limit"))


def select(value, pointer):
    for token in pointer.split("/")[1:]:
        key = token.replace("~1", "/").replace("~0", "~")
        if isinstance(value, dict) and key in value:
            value = value[key]
        elif (
            isinstance(value, list) and key.isascii() and key.isdecimal() and int(key) < len(value)
        ):
            value = value[int(key)]
        else:
            raise Http404("No value at this JSON Pointer.")
    return value


def sliced_response(response, params):
    if isinstance(response, Response):
        payload = response.data
    else:
        content = response.content.decode(response.charset)
        payload = json.loads(content) if "json" in response["Content-Type"] else content
    value = select(payload, params.get("pointer", ""))
    result = {"data": value}
    if isinstance(payload, dict) and "revision" in payload:
        result["revision"] = payload["revision"]
    elif response.has_header("X-Curriculum-Revision"):
        result["revision"] = int(response["X-Curriculum-Revision"])
    if "offset" in params or "limit" in params:
        if not isinstance(value, (list, str)):
            raise ValidationError({"pointer": "Select an array or text to page through it."})
        offset = params.get("offset", 0)
        end = offset + params.get("limit", 20)
        result.update(
            data=value[offset:end],
            offset=offset,
            total=len(value),
            next_offset=end if end < len(value) else None,
        )
    return Response(result, headers={"Cache-Control": "private, no-store"})


_Method = TypeVar("_Method", bound=Callable[..., Any])


def curriculum_read(
    *, responses: Any, summary: str, parameters: Sequence[Any] = (), **schema: Any
) -> Callable[[_Method], _Method]:
    def decorate(method):
        @wraps(method)
        def read(view, request, *args, **kwargs):
            response = method(view, request, *args, **kwargs)
            if response.status_code != 200 or not wants_slice(request.query_params):
                return response
            serializer = ReadSliceParameters(data=request.query_params)
            serializer.is_valid(raise_exception=True)
            return sliced_response(response, serializer.validated_data)

        return extend_schema(
            summary=summary,
            description=(
                "Optional pointer selects data from the normal response. A pointer, offset or "
                "limit returns an envelope with data and the source revision when available. "
                "Array and text slices also include offset, total and next_offset."
            ),
            parameters=[*parameters, ReadSliceParameters],
            responses=responses,
            **schema,
        )(read)

    return decorate
