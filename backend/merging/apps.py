from django.apps import AppConfig

class MergingConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'merging'
    verbose_name = 'Selective Context Merging'
