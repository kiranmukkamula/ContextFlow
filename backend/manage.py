#!/usr/bin/env python
"""Django's command-line utility for administrative tasks."""
import os
import sys
from pathlib import Path

def setup_environment():
    """Ensure virtualenv site-packages and namespace packages are accessible even when invoked via system python."""
    base_dir = Path(__file__).resolve().parent
    venv_site_packages = base_dir / 'venv' / 'Lib' / 'site-packages'
    if venv_site_packages.exists():
        site_str = str(venv_site_packages)
        if site_str not in sys.path:
            import site
            site.addsitedir(site_str)

def main():
    """Run administrative tasks."""
    setup_environment()
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Couldn't import Django. Are you sure it's installed and "
            "available on your PYTHONPATH environment variable? Did you "
            "forget to activate a virtual environment?"
        ) from exc
    execute_from_command_line(sys.argv)

if __name__ == '__main__':
    main()