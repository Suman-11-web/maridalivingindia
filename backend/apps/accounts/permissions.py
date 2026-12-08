from rest_framework.permissions import BasePermission


class IsAdminStaff(BasePermission):
    """Allows access only to active authenticated staff or superuser accounts."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and (user.is_staff or user.is_superuser))


def capability_permission(capability: str):
    class _CapabilityPermission(IsAdminStaff):
        def has_permission(self, request, view):
            if not super().has_permission(request, view):
                return False
            return request.user.has_capability(capability)

    _CapabilityPermission.__name__ = f"Has_{capability}"
    return _CapabilityPermission
