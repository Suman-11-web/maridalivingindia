from django.db import models


class Invoice(models.Model):
    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="invoice")
    invoice_number = models.CharField(max_length=40, unique=True, db_index=True)
    issued_at = models.DateTimeField(auto_now_add=True)
    business_name_snapshot = models.CharField(max_length=180, default="Mrida Living India")
    business_address_snapshot = models.TextField(blank=True)
    business_email_snapshot = models.EmailField(blank=True)
    business_phone_snapshot = models.CharField(max_length=40, blank=True)
    tax_identifier_snapshot = models.CharField(max_length=80, blank=True)
    tax_rate_percent_snapshot = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-issued_at"]

    def __str__(self):
        return self.invoice_number
