from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand, CommandError

from curriculum.permissions import EDITOR_GROUP, READER_GROUP


class Command(BaseCommand):
    help = "Grant an existing local user permission to read and edit curricula."

    def add_arguments(self, parser):
        parser.add_argument("username")

    def handle(self, *args, **options):
        user = get_user_model().objects.filter(username=options["username"], is_active=True).first()
        if user is None:
            raise CommandError("No active user with that username.")
        for name in (READER_GROUP, EDITOR_GROUP):
            user.groups.add(Group.objects.get_or_create(name=name)[0])
        self.stdout.write(f"Curriculum access granted to {user.get_username()}.")
