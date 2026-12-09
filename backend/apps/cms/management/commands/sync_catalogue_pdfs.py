"""
Idempotent management command to persist the official Wedding and Corporate
catalogue PDFs into Django's persistent MEDIA_ROOT storage (WebsiteSettings).

Usage:
  python manage.py sync_catalogue_pdfs --dry-run
  python manage.py sync_catalogue_pdfs --execute
  python manage.py sync_catalogue_pdfs --execute --source-dir /path/to/pdfs
"""
from pathlib import Path
from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand
from apps.cms.models import WebsiteSettings
from apps.cms.views import CATALOGUE_PDF_FILES, _candidate_catalogue_paths, invalidate_cms_cache


class Command(BaseCommand):
    help = (
        "Persist Wedding and Corporate catalogue PDFs into Django MEDIA_ROOT storage "
        "and attach them to WebsiteSettings. Defaults to --dry-run; pass --execute to write."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--execute",
            action="store_true",
            help="Copy discovered PDFs into persistent MEDIA_ROOT storage and update WebsiteSettings.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Preview which PDF files would be persisted without modifying storage or DB.",
        )
        parser.add_argument(
            "--source-dir",
            type=str,
            default="",
            help="Optional directory containing the source Wedding and Corporate PDF files.",
        )
        parser.add_argument(
            "--overwrite",
            action="store_true",
            help="Replace already-uploaded catalogue PDFs in WebsiteSettings.",
        )

    def _find_source(self, bundled_name: str, source_dir: str) -> Path | None:
        if source_dir:
            explicit = Path(source_dir).expanduser() / bundled_name
            if explicit.is_file():
                return explicit
        for candidate in _candidate_catalogue_paths(bundled_name):
            if candidate.is_file():
                return candidate
        return None

    def handle(self, *args, **options):
        execute = bool(options.get("execute")) and not bool(options.get("dry_run"))
        overwrite = bool(options.get("overwrite"))
        source_dir = (options.get("source_dir") or "").strip()
        ws = WebsiteSettings.get_solo()
        mode = "EXECUTE" if execute else "DRY-RUN"
        self.stdout.write(f"[sync_catalogue_pdfs] Mode={mode}, MEDIA_ROOT={settings.MEDIA_ROOT}")

        updated_any = False
        for seg, (bundled_name, _) in CATALOGUE_PDF_FILES.items():
            field_name = "wedding_catalogue_pdf" if seg == "wedding" else "corporate_catalogue_pdf"
            toggle_name = "show_wedding_catalogue" if seg == "wedding" else "show_corporate_catalogue"
            current = getattr(ws, field_name)
            already_stored = bool(current and current.name and current.storage.exists(current.name))

            if already_stored and not overwrite:
                self.stdout.write(f"  OK ({seg}): already persisted at {current.name} (use --overwrite to replace).")
                continue

            src = self._find_source(bundled_name, source_dir)
            if not src:
                self.stdout.write(
                    self.style.WARNING(
                        f"  MISSING ({seg}): {bundled_name} not found. Upload it via Admin -> Website Settings "
                        f"or pass --source-dir <dir>."
                    )
                )
                continue

            if not execute:
                self.stdout.write(f"  WOULD PERSIST ({seg}): {src} -> MEDIA_ROOT/catalogues/ (.pdf)")
                continue

            old_name = current.name if already_stored else ""
            with open(src, "rb") as fh:
                current.save(bundled_name, File(fh), save=False)
            setattr(ws, toggle_name, True)
            updated_any = True
            if old_name and old_name != current.name:
                current.storage.delete(old_name)
            self.stdout.write(self.style.SUCCESS(f"  PERSISTED ({seg}): {src.name} -> {current.name}"))

        if execute and updated_any:
            ws.save()
            invalidate_cms_cache()
            self.stdout.write(self.style.SUCCESS("[sync_catalogue_pdfs] WebsiteSettings saved and CMS cache invalidated."))
