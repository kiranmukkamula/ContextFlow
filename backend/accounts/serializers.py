from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth.password_validation import validate_password
from .models import User

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'email', 'name', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at')

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    password_confirm = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = ('id', 'email', 'name', 'password', 'password_confirm')
        extra_kwargs = {
            'email': {'required': True, 'validators': []},
            'name': {'required': False},
        }

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm', None)
        email = validated_data['email'].strip().lower()
        name = validated_data.get('name', '').strip()
        existing_user = User.objects.filter(email=email).first()

        if existing_user:
            if existing_user.is_active:
                raise serializers.ValidationError({
                    "email": "An active account with this email already exists. Please sign in instead."
                })
            # Allow refreshing credentials for an unverified pending account
            existing_user.set_password(validated_data['password'])
            if name:
                existing_user.name = name
            existing_user.save()
            return existing_user

        user = User.objects.create_user(
            email=email,
            password=validated_data['password'],
            name=name,
            is_active=False,
        )
        return user

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        for key in ('email', self.username_field):
            if key in attrs and isinstance(attrs[key], str):
                attrs[key] = attrs[key].strip().lower()

        email = attrs.get(self.username_field) or attrs.get('email')
        password = attrs.get('password')
        if email and password:
            user_obj = User.objects.filter(email=email).first()
            if user_obj and not user_obj.is_active and user_obj.check_password(password):
                raise serializers.ValidationError({
                    "detail": "Email not verified yet. Please click the one-time verification link sent to your inbox before signing in."
                })

        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        return data

class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, validators=[validate_password])

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError("Old password is not correct.")
        return value
