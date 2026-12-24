from django.contrib import admin
from django.contrib.auth.views import LoginView, LogoutView
from django.urls import include, path
from django.views.generic import RedirectView
from drf_spectacular.views import SpectacularAPIView

urlpatterns = [
    path("", RedirectView.as_view(url="/curriculum/browse/", permanent=False)),
    path("admin/", admin.site.urls),
    path("accounts/login/", LoginView.as_view(), name="login"),
    path("accounts/logout/", LogoutView.as_view(), name="logout"),
    path("curriculum/", include("curriculum.urls")),
    path("api/v2/curricula/", include("curriculum.api.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="openapi-schema"),
]
