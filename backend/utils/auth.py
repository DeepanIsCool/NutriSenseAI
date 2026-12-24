"""
Who is asking.

The browser sends the Firebase ID token it got at sign-in. The user id is read from that
token after Firebase has verified it, never from anything else in the request.
"""

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth

_bearer = HTTPBearer(auto_error=False)


def current_user_id(token: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> str:
    """Return the Firebase UID of the signed-in user, or answer 401."""
    if token is None or not token.credentials:
        raise HTTPException(status_code=401, detail="Sign in first.")
    try:
        return auth.verify_id_token(token.credentials)["uid"]
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Sign in again.") from exc
