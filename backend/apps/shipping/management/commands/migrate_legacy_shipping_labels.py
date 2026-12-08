import hashlib
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand
from apps.shipping.models import Shipment


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class Command(BaseCommand):
    help = (
        "Safely migrate legacy public-media shipping labels into PRIVATE_MEDIA_ROOT. "
        "Runs in --dry-run mode by default; pass --execute to copy, verify SHA-256, and remove public copies."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--execute",
            action="store_true",
            help="Perform verified copy to PRIVATE_MEDIA_ROOT and remove public media copy.",
        )

    def handle(self, *args, **options):
        execute = options["execute"]
        media_root = Path(settings.MEDIA_ROOT).resolve()
        private_root = Path(settings.PRIVATE_MEDIA_ROOT).resolve()
        private_root.mkdir(parents=True, exist_ok=True)

        migrated = 0
        already_private = 0
        missing = 0

        for shipment in Shipment.objects.exclude(label_file="").exclude(label_file__isnull=True):
            rel = Path(shipment.label_file.name)
            public_path = (media_root / rel).resolve()
            private_path = (private_root / rel).resolve()

            if private_path.exists():
                already_private += 1
                if public_path.exists() and execute:
                    if _sha256(public_path) == _sha256(private_path):
                        public_path.unlink()
                        self.stdout.write(f"[CLEANED PUBLIC DUPLICATE] {rel}")
                continue

            if not public_path.exists():
                missing += 1
                self.stdout.write(self.style.WARNING(f"[MISSING] {rel} (shipment #{shipment.pk})"))
                continue

            if not execute:
                self.stdout.write(f"[DRY-RUN] Would migrate {rel} -> PRIVATE_MEDIA_ROOT/{rel}")
                migrated += 1
                continue

            private_path.parent.mkdir(parents=True, exist_ok=True)
            src_hash = _sha256(public_path)
            private_path.write_bytes(public_path.read_bytes())
            dst_hash = _sha256(private_path)
            if src_hash != dst_hash:
                private_path.unlink(missing_ok=True)
                raise RuntimeError(f"Hash verification failed while migrating {rel}")
            public_path.unlink()
            migrated += 1
            self.stdout.write(self.style.SUCCESS(f"[MIGRATED & VERIFIED] {rel}"))

        mode = "EXECUTED" if execute else "DRY-RUN"
        self.stdout.write(
            f"Summary ({mode}): migrated={migrated}, already_private={already_private}, missing={missing}"
        )
