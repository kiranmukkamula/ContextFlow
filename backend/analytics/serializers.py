from rest_framework import serializers
from .models import ProductEvent

class ProductEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductEvent
        fields = ('id', 'event_name', 'properties', 'created_at')
        read_only_fields = fields
