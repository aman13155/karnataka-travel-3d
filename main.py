"""Vercel entry point. The real app lives in backend/main.py; this file only loads it so Vercel finds `app` at the project root."""
import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location("kt_backend", Path(__file__).resolve().parent / "backend" / "main.py")
_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)
app = _mod.app
