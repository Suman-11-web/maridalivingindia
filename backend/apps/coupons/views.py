from decimal import Decimal
from rest_framework import serializers, status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import capability_permission
from apps.coupons.models import Coupon
from apps.coupons.services import validate_and_calculate_coupon


class CouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = [
            "id", "code", "description", "discount_type", "discount_value",
            "min_order_value", "max_discount_amount", "starts_at", "expires_at",
            "usage_limit", "times_used", "applicable_categories", "applicable_products",
            "is_active", "created_at",
        ]
        read_only_fields = ["times_used", "created_at"]


class PublicCouponValidateView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        code = request.data.get("code", "")
        try:
            subtotal = Decimal(str(request.data.get("subtotal", "0")))
        except Exception:
            subtotal = Decimal("0.00")
        res = validate_and_calculate_coupon(
            code=code,
            subtotal=subtotal,
            product_ids=request.data.get("product_ids") or [],
            category_ids=request.data.get("category_ids") or [],
        )
        if not res["valid"]:
            return Response({"valid": False, "discount": "0.00", "message": res["message"]}, status=status.HTTP_400_BAD_REQUEST)
        return Response({
            "valid": True,
            "code": res["code"],
            "discount": str(res["discount"]),
            "message": res["message"],
        })


class AdminCouponViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_catalogue")]
    serializer_class = CouponSerializer
    queryset = Coupon.objects.all()
    pagination_class = None
