from . import auth as auth
from . import firestore as firestore

def get_app(name: str = "[DEFAULT]") -> object: ...
def initialize_app(
    credential: object | None = ...,
    options: dict[str, object] | None = ...,
    name: str = "[DEFAULT]",
) -> object: ...
