from rest_framework import status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import capability_permission
from apps.catalogue.models import GiftPackaging
from apps.catalogue.serializers import GiftPackagingSerializer
from apps.hampers.models import HamperBoxSize, HamperComponent
from apps.hampers.serializers import HamperBoxSizeSerializer, HamperComponentSerializer
from apps.hampers.services import validate_and_price_hamper


class PublicHamperBuilderOptionsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        boxes = HamperBoxSize.objects.filter(is_active=True)
        components = HamperComponent.objects.filter(is_active=True)
        packaging = GiftPackaging.objects.filter(is_active=True)
        return Response({
            "boxes": HamperBoxSizeSerializer(boxes, many=True, context={"request": request}).data,
            "components": HamperComponentSerializer(components, many=True, context={"request": request}).data,
            "packaging": GiftPackagingSerializer(packaging, many=True, context={"request": request}).data,
            "component_categories": [
                {"code": code, "label": label} for code, label in HamperComponent.CATEGORY_CHOICES
            ],
            "ribbon_colors": [
                "Champagne Gold Satin",
                "Signature Olive Grosgrain",
                "Warm Ivory Silk",
                "Blush Rose Organza",
                "Deep Forest Velvet",
            ],
            "wrapping_styles": [
                "Signature Olive Linen",
                "Warm Ivory Botanical Tissue",
                "Gold-Foiled Festive Wrap",
                "Minimalist Kraft & Wax Seal",
            ],
        })


class PublicHamperValidateView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            priced = validate_and_price_hamper(request.data)
        except ValueError as exc:
            return Response({"valid": False, "message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({
            "valid": True,
            "box_size": HamperBoxSizeSerializer(priced["box_size"], context={"request": request}).data,
            "packaging": GiftPackagingSerializer(priced["packaging"], context={"request": request}).data if priced["packaging"] else None,
            "total_items_count": priced["total_items_count"],
            "box_price": str(priced["box_price"]),
            "packaging_price": str(priced["packaging_price"]),
            "components_subtotal": str(priced["components_subtotal"]),
            "total_price": str(priced["total_price"]),
            "items": [
                {
                    "component_id": i["component_id"],
                    "name": i["name"],
                    "category": i["category"],
                    "unit_price": str(i["unit_price"]),
                    "quantity": i["quantity"],
                    "line_total": str(i["line_total"]),
                    "image_url": i["image_url"],
                }
                for i in priced["items"]
            ],
        })


class AdminHamperBoxViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_catalogue")]
    serializer_class = HamperBoxSizeSerializer
    queryset = HamperBoxSize.objects.all()
    pagination_class = None


class AdminHamperComponentViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_catalogue")]
    serializer_class = HamperComponentSerializer
    queryset = HamperComponent.objects.all()
    pagination_class = None
