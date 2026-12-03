"""Company name -> Sinhala/Tamil is filled in automatically by an offline JS helper."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from app.models import Application

JS = Path(__file__).resolve().parent.parent / "app" / "static" / "js" / "name-translit.js"


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not installed")
def test_translit_outputs():
    script = (
        f"const T=require({json.dumps(str(JS))});"
        "const n='Qorvena Holdings (Pvt) Ltd';"
        "console.log(JSON.stringify({"
        "si:T.transliterate(n,'si'),ta:T.transliterate(n,'ta'),"
        "lk:T.transliterate('Lanka','si'),empty:T.transliterate('   ','si')}))"
    )
    out = json.loads(subprocess.check_output(["node", "-e", script], text=True, encoding="utf-8"))
    assert out["lk"] == "ලංකා"
    assert out["empty"] == ""
    for lang, ending in (("si", "(පුද්ගලික) සමාගම"), ("ta", "(தனியார்) கம்பனி")):
        assert out[lang].endswith(ending)
        assert "Qorvena" not in out[lang] and "Holdings" not in out[lang]  # fully converted, no English left


def test_step1_loads_helper_and_no_external_api(client):
    r = client.get("/registration/start")
    page = client.get(r.headers["Location"])
    html = page.data.decode()
    assert "js/name-translit.js" in html
    assert html.index("js/name-translit.js") < html.index("js/company-registration.js")
    assert "mymemory" not in page.headers["Content-Security-Policy"]
    assert Application.query.count() == 1