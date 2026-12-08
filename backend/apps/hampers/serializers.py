from rest_framework import serializers
from apps.hampers.models import HamperBoxSize, HamperComponent


class HamperBoxSizeSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = HamperBoxSize
        fields = [
            "id", "name", "slug", "description", "base_price", "min_items",
            "max_items", "dimensions_label", "image", "image_static_url",
            "image_url", "is_active", "display_order",
        ]

    def get_image_url(self, obj):
        if obj.image:
            request = self.context.get("request")
            return request.build_absolute_uri(obj.image.url) if request else obj.image.url
        return obj.image_static_url


class HamperComponentSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()
    category_label = serializers.CharField(source="get_component_category_display", read_only=True)

    class Meta:
        model = HamperComponent
        fields = [
            "id", "name", "slug", "sku", "component_category", "category_label",
            "description", "price", "stock_quantity", "max_per_hamper",
            "image", "image_static_url", "image_url", "is_active", "is_demo", "display_order",
        ]

    def get_image_url(self, obj):
        if obj.image:
            request = self.context.get("request")
            return request.build_absolute_uri(obj.image.url) if request else obj.image.url
        return obj.image_static_url
