"""
Stand-ins for Firebase and Gemini, so the real routes run with no keys and no network.

Firestore is an in-memory store that applies the filters, order and limit it is given.
Gemini records every call and answers with a fixed reply for each kind of prompt.
"""

import itertools
import json
import sys
import types

STORE: dict[str, dict[str, dict]] = {}
MODEL_CALLS: list[tuple[str, object]] = []
# A test may put its own reply here; it is used once per model call until cleared.
MODEL_REPLY: dict[str, str] = {}
_ids = itertools.count(1)


def reset() -> None:
    STORE.clear()
    MODEL_CALLS.clear()
    MODEL_REPLY.clear()


class _Document:
    def __init__(self, collection: str, key: str) -> None:
        self._collection, self.id = collection, key

    def get(self):
        data = STORE.get(self._collection, {}).get(self.id)
        return types.SimpleNamespace(exists=data is not None, id=self.id, to_dict=lambda: data)

    def set(self, data: dict) -> None:
        STORE.setdefault(self._collection, {})[self.id] = data


class _Query:
    def __init__(self, collection, filters=(), order=None, limit=None) -> None:
        self._c, self._f, self._o, self._n = collection, filters, order, limit

    def where(self, field, op, value):
        return _Query(self._c, self._f + ((field, op, value),), self._o, self._n)

    def order_by(self, field, direction=None):
        return _Query(self._c, self._f, (field, direction), self._n)

    def limit(self, count):
        return _Query(self._c, self._f, self._o, count)

    def document(self, key=None):
        return _Document(self._c, key or f"doc{next(_ids)}")

    def _keep(self, data: dict) -> bool:
        checks = {"==": lambda a, b: a == b, ">=": lambda a, b: a >= b}
        return all(field in data and checks[op](data[field], value) for field, op, value in self._f)

    def stream(self):
        rows = [(key, data) for key, data in STORE.get(self._c, {}).items() if self._keep(data)]
        if self._o:
            rows.sort(key=lambda row: row[1][self._o[0]], reverse=self._o[1] == "DESCENDING")
        return iter(
            types.SimpleNamespace(id=key, to_dict=lambda d=data: dict(d)) for key, data in rows[: self._n]
        )


class _Database:
    def collection(self, name: str) -> _Query:
        return _Query(name)


class _Model:
    def __init__(self, name: str) -> None:
        self.name = name

    def generate_content(self, content, **_kwargs):
        MODEL_CALLS.append((self.name, content))
        prompt = content if isinstance(content, str) else content[0]
        if "7-day" in prompt:
            kind, reply = "plan", {
                "days": [
                    {"day": n, "meals": {m: {"name": f"stub {m}", "calories": 500} for m in ("breakfast", "lunch", "dinner", "snack")}}
                    for n in range(1, 8)
                ]
            }
        elif "food image" in prompt:
            kind, reply = "photo", {
                "food_name": f"Stub meal {len(MODEL_CALLS)}",
                "calories": 350,
                "protein_g": 42.0,
                "carbs_g": 0.0,
                "fat_g": 18.0,
                "allergens": [],
                "confidence": 0.95,
            }
        else:
            kind, reply = "coach", "Stub reply."
        text = MODEL_REPLY.get(kind) or (reply if isinstance(reply, str) else json.dumps(reply))
        return types.SimpleNamespace(text=text)


def verify_id_token(token: str) -> dict:
    """'token-u1' belongs to user u1. Anything else is refused, as Firebase refuses a bad token."""
    if not token.startswith("token-"):
        raise ValueError("Could not verify the token.")
    return {"uid": token.removeprefix("token-")}


def install() -> None:
    """Put the stand-ins in sys.modules before any backend module is imported."""
    firebase = types.ModuleType("firebase_admin")
    firebase._apps = {"default": True}
    firebase.initialize_app = lambda *a, **k: None
    firestore = types.ModuleType("firebase_admin.firestore")
    firestore.client = _Database
    firestore.Query = types.SimpleNamespace(DESCENDING="DESCENDING")
    credentials = types.ModuleType("firebase_admin.credentials")
    credentials.Certificate = lambda path: None
    credentials.ApplicationDefault = lambda: None
    auth = types.ModuleType("firebase_admin.auth")
    auth.verify_id_token = verify_id_token
    firebase.firestore, firebase.credentials, firebase.auth = firestore, credentials, auth

    genai = types.ModuleType("google.generativeai")
    genai.configure = lambda **k: None
    genai.GenerativeModel = _Model
    genai_types = types.ModuleType("google.generativeai.types")
    genai_types.HarmCategory = types.SimpleNamespace(HARM_CATEGORY_HARASSMENT=1, HARM_CATEGORY_HATE_SPEECH=2)
    genai_types.HarmBlockThreshold = types.SimpleNamespace(BLOCK_NONE=0)
    genai.types = genai_types

    sys.modules.setdefault("google", types.ModuleType("google"))
    sys.modules.update(
        {
            "firebase_admin": firebase,
            "firebase_admin.firestore": firestore,
            "firebase_admin.credentials": credentials,
            "firebase_admin.auth": auth,
            "google.generativeai": genai,
            "google.generativeai.types": genai_types,
        }
    )
