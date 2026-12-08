from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.middleware.csrf import get_token
from rest_framework import serializers, status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from apps.accounts.models import AdminUser, StaffRole
from apps.accounts.permissions import IsAdminStaff, capability_permission
from apps.audit.models import log_admin_action


class StaffRoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = StaffRole
        fields = "__all__"


class AdminUserSerializer(serializers.ModelSerializer):
    role_name = serializers.CharField(source="role.name", read_only=True)
    capabilities = serializers.SerializerMethodField()

    class Meta:
        model = AdminUser
        fields = [
            "id", "username", "email", "first_name", "last_name", "phone",
            "is_active", "is_staff", "is_superuser", "role", "role_name",
            "capabilities", "last_login", "created_at",
        ]
        read_only_fields = ["last_login", "created_at"]

    def get_capabilities(self, obj):
        caps = [
            "can_manage_catalogue", "can_manage_orders", "can_verify_payments",
            "can_manage_customers", "can_manage_cms", "can_manage_settings", "can_view_reports",
        ]
        return {c: obj.has_capability(c) for c in caps}


class AdminCSRFTokenView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"csrfToken": get_token(request)})


class AdminLoginView(APIView):
    """
    HttpOnly session-cookie authentication (no tokens stored in localStorage).
    Includes per-IP/email brute-force lockout protection.
    """
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        identifier = (request.data.get("email") or request.data.get("username") or "").strip().lower()
        password = request.data.get("password") or ""
        if not identifier or not password:
            return Response({"message": "Email/username and password are required."}, status=status.HTTP_400_BAD_REQUEST)

        lock_key = f"admin_login_fail:{identifier}"
        fails = cache.get(lock_key, 0)
        if fails >= 6:
            return Response(
                {"message": "Too many failed login attempts. Please wait 15 minutes before trying again."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        user_obj = AdminUser.objects.filter(email__iexact=identifier).first() or AdminUser.objects.filter(username__iexact=identifier).first()
        user = authenticate(request, username=user_obj.username, password=password) if user_obj else None

        if not user or not user.is_active or not (user.is_staff or user.is_superuser):
            cache.set(lock_key, fails + 1, 900)
            return Response({"message": "Invalid administrator credentials."}, status=status.HTTP_401_UNAUTHORIZED)

        cache.delete(lock_key)
        login(request, user)
        csrf_token = get_token(request)
        log_admin_action(request, "ADMIN_LOGIN", "AdminUser", user.id, f"Admin signed in: {user.email}")
        return Response({"user": AdminUserSerializer(user).data, "csrfToken": csrf_token})


class AdminLogoutView(APIView):
    permission_classes = [IsAdminStaff]

    def post(self, request):
        log_admin_action(request, "ADMIN_LOGOUT", "AdminUser", request.user.id, f"Admin signed out: {request.user.email}")
        logout(request)
        return Response({"success": True})


class AdminMeView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, request):
        return Response({"user": AdminUserSerializer(request.user).data})


class AdminChangePasswordView(APIView):
    permission_classes = [IsAdminStaff]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        current_password = request.data.get("current_password") or ""
        new_password = request.data.get("new_password") or ""
        if not current_password or not new_password:
            return Response({"message": "Current password and new password are required."}, status=status.HTTP_400_BAD_REQUEST)
        if not request.user.check_password(current_password):
            return Response({"message": "Current password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        if current_password == new_password:
            return Response({"message": "New password must be different from your current password."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            validate_password(new_password, user=request.user)
        except DjangoValidationError as exc:
            return Response({"message": " ".join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(new_password)
        request.user.save(update_fields=["password"])
        update_session_auth_hash(request, request.user)
        csrf_token = get_token(request)
        log_admin_action(request, "ADMIN_PASSWORD_CHANGED", "AdminUser", request.user.id, f"Admin changed password: {request.user.email}")
        return Response({"success": True, "message": "Password updated securely.", "csrfToken": csrf_token})


class AdminStaffRoleViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_settings")]
    serializer_class = StaffRoleSerializer
    queryset = StaffRole.objects.all()
    pagination_class = None


class AdminStaffUserViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_settings")]
    serializer_class = AdminUserSerializer
    queryset = AdminUser.objects.select_related("role").all()
    pagination_class = None

    def perform_create(self, serializer):
        password = self.request.data.get("password")
        user = serializer.save(is_staff=True)
        if password:
            user.set_password(password)
            user.save(update_fields=["password"])
        log_admin_action(self.request, "STAFF_CREATED", "AdminUser", user.id, f"Created staff account {user.email}")
