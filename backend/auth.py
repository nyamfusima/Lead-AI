import os
from typing import Optional, Dict, Any
from jose import jwt, JWTError

SECRET = os.environ.get("AUTH_JWT_SECRET")
ALGORITHM = os.environ.get("AUTH_JWT_ALG", "HS256")


def verify_jwt(token: str) -> Optional[Dict[str, Any]]:
    """Verify JWT using HS256 secret if provided, otherwise accept mock tokens.

    - If `AUTH_JWT_SECRET` is set, perform real verification using `python-jose`.
    - If not set, accept tokens that start with `mock-` and return a minimal payload.
    """
    if not token:
        return None

    if SECRET:
        try:
            payload = jwt.decode(token, SECRET, algorithms=[ALGORITHM])
            return payload
        except JWTError:
            return None

    # Mock verification for local/dev: token starting with `mock-` is valid
    if token.startswith("mock-"):
        return {"sub": token[5:], "email": f"{token[5:]}@example.com"}

    return None
