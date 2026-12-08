from rest_framework import generics, serializers
from apps.accounts.permissions import capability_permission
from apps.audit.models import AdminActivityLog


class AdminActivityLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdminActivityLog
        fields = ["id", "actor_email", "action", "entity_type", "entity_id", "summary", "metadata", "ip_address", "created_at"]


class AdminActivityLogListView(generics.ListAPIView):
    permission_classes = [capability_permission("can_manage_settings")]
    serializer_class = AdminActivityLogSerializer
    queryset = AdminActivityLog.objects.all()
