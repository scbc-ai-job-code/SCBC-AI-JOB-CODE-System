from urllib.parse import urlparse


def is_safe_next(target):
    if not target or "\\" in target or not target.startswith("/") or target.startswith("//"):
        return False
    parsed = urlparse(target)
    return not parsed.scheme and not parsed.netloc
