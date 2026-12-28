"""Django-owned entry points and crawlable public curriculum pages."""

import json
from pathlib import Path
from urllib.parse import urljoin

from django.conf import settings
from django.contrib.auth.views import redirect_to_login
from django.db import transaction
from django.http import Http404, HttpResponse
from django.middleware.csrf import get_token
from django.shortcuts import redirect, render
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie

from curriculum.formats import legacy
from curriculum.models import CurriculumDefinition
from curriculum.permissions import can_edit, can_read_internal, read_scope
from curriculum.services.documents import public_entity_headers, scoped_document
from curriculum.services.markdown import safe_markdown
from curriculum.services.movement import superseded_target
from curriculum.services.reader import backlinks, normal, reference_names

APP_DIR = Path(__file__).resolve().parents[1]


def branding():
    name = getattr(settings, "CURRICULUM_BRAND_NAME", "Budapest School")
    return {
        "brand_name": name,
        "brand_title": "BPS Kurikulum" if name == "Budapest School" else f"{name} · Kurikulum",
        "brand_home": getattr(settings, "CURRICULUM_BRAND_HOME", "https://budapestschool.org"),
        "brand_editor_home": getattr(settings, "CURRICULUM_BRAND_EDITOR_HOME", "/home"),
        "logout_url": getattr(settings, "CURRICULUM_LOGOUT_URL", ""),
    }


def assets():
    manifest = json.loads((APP_DIR / "static/curriculum/manifest.json").read_text())
    entry = manifest["src/main.tsx"]
    return {
        "script_url": urljoin(settings.STATIC_URL, "curriculum/" + entry["file"]),
        "style_urls": [
            urljoin(settings.STATIC_URL, "curriculum/" + css) for css in entry.get("css", [])
        ],
    }


def _editor_shell(request, mode):
    if not request.user.is_authenticated:
        return redirect_to_login(request.get_full_path())
    if not can_edit(request.user):
        raise Http404
    try:
        context = assets()
    except (OSError, KeyError, ValueError):
        return HttpResponse("A kurikulumszerkesztő felületét előbb le kell fordítani.", status=503)
    context.update(
        **branding(),
        mode=mode,
        can_edit=True,
        can_internal=True,
        scope="preview",
        csrf_token_value=get_token(request),
    )
    response = render(request, "curriculum/app.html", context)
    response["X-Robots-Tag"] = "noindex, nofollow"
    return response


@ensure_csrf_cookie
@never_cache
def editor(request, code=None, kind=None, slug=None):
    return _editor_shell(request, "editor")


def _legacy_browse(request, code, kind, slug):
    params = request.GET.copy()
    view = params.get("view")
    base = f"/curriculum/browse/{code}/"
    if kind and slug:
        base += f"{kind}/{slug}/"
    if code == "BPS-JOLLET" and view == "eq-tablazat":
        return redirect(base.replace("/browse/", "/editor/") + "?" + params.urlencode())
    if code == "BPS-JOLLET" and view == "erzelmi-neveles":
        if params.get("editing") == "1":
            params["scope"] = "internal"
        params.pop("editing", None)
        params.pop("view", None)
        target = base if kind else base + "strand/erzelmi-intelligencia/"
        return redirect(target + ("?" + params.urlencode() if params else ""))
    if view == "browse-overview" and "dy" in params:
        params.pop("view")
        return redirect(base + "?" + params.urlencode())
    return None


def browse_detail(cur, document, kind, slug, scope):
    entity = next((e for e in document["entities"] if e["type"] == kind and e["id"] == slug), None)
    if entity is None:
        raise Http404
    return {
        "stages": document.get("vocabularies", {}).get("stages", {}),
        "entity": entity,
        "body_html": safe_markdown(
            entity.get("body") or entity.get("summary") or "",
            cur.code,
            reference_names(document),
            tool_html=kind == "tool" and bool(entity.get("body")),
            scope=scope,
        ),
        "outcome_groups": list(legacy.outcome_lists(entity)),
        "backlinks": backlinks(document, kind + "/" + slug),
        "children": [
            {"kind": target, "slug": ref}
            for field, target in [
                ("subStrands", "strand"),
                ("units", "unit"),
                ("lessons", "lesson"),
                ("concepts", "concept"),
                ("tools", "tool"),
            ]
            for ref in entity.get(field, [])
            if isinstance(ref, str)
        ],
    }


def browse_contents(cur, scope, kind, slug, query):
    context = {}
    document = None
    if kind and slug or scope != "public":
        with transaction.atomic():
            cur = CurriculumDefinition.objects.select_for_update().get(pk=cur.pk)
            document = scoped_document(cur, scope)
        context["curriculum"] = {**document["curriculum"], "code": cur.code}
    if kind and slug:
        context.update(browse_detail(cur, document, kind, slug, scope))
    else:
        nodes = (
            public_entity_headers(cur, limit=None)
            if scope == "public"
            else [
                {"owner": e["type"] + "/" + e["id"], "name": e["name"]}
                for e in document["entities"]
            ]
        )
        terms = normal(query).split()
        if terms:
            nodes = [n for n in nodes if all(t in normal(n["name"]) for t in terms)]
        context["learning_nodes"] = nodes[:100]
    return context


@ensure_csrf_cookie
@never_cache
def browse(request, code=None, kind=None, slug=None):
    if code and (legacy_response := _legacy_browse(request, code, kind, slug)):
        return legacy_response
    if (
        request.GET.get("scope") in {"internal", "preview"} or request.GET.get("editing") == "1"
    ) and not request.user.is_authenticated:
        return redirect_to_login(request.get_full_path())
    scope = read_scope(request.user, request.GET)
    cur = CurriculumDefinition.objects.filter(code=code).first() if code else None
    if code and cur is None:
        raise Http404
    scope_suffix = "" if scope == "public" else f"?scope={scope}"
    if cur and (target := superseded_target(cur)):
        if kind and slug:
            return redirect(
                f"/curriculum/browse/{target['curriculum']}/{kind}/{slug}/" + scope_suffix,
                permanent=True,
            )
        return redirect(
            f"/curriculum/browse/{target['curriculum']}/strand/{target['strand']}/" + scope_suffix,
            permanent=True,
        )
    context = {
        **branding(),
        "mode": "browse",
        "can_edit": can_edit(request.user),
        "can_internal": can_read_internal(request.user),
        "scope": scope,
        "scope_suffix": scope_suffix,
        "csrf_token_value": get_token(request),
        "catalog": [
            item
            for item in CurriculumDefinition.objects.all().order_by("name")
            if not superseded_target(item)
        ],
        "curriculum": cur,
    }
    try:
        context.update(assets())
    except (OSError, KeyError, ValueError):
        pass
    if cur:
        context.update(browse_contents(cur, scope, kind, slug, request.GET.get("q", "")))
    response = render(request, "curriculum/app.html", context)
    if scope != "public":
        response["X-Robots-Tag"] = "noindex, nofollow"
    return response


def legacy_entity(request, code, kind, slug):
    suffix = "?" + request.GET.urlencode() if request.GET else ""
    return redirect(f"/curriculum/browse/{code}/{kind}/{slug}/" + suffix, permanent=True)
