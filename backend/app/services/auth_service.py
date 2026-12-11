from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.repositories.user_repo import UserRepository
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserPublic


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def register(self, payload: RegisterRequest) -> AuthResponse:
        existing = self.users.get_by_email(payload.email)
        if existing is not None:
            raise ConflictError("An account with this email already exists.")

        password_hash = hash_password(payload.password)
        try:
            user = self.users.create(
                name=payload.name,
                email=payload.email,
                password_hash=password_hash,
                role=payload.role,
            )
        except IntegrityError as exc:
            self.db.rollback()
            raise ConflictError("An account with this email already exists.") from exc

        token = create_access_token(user_id=user.id, role=user.role)
        return AuthResponse(access_token=token, user=UserPublic.model_validate(user))

    def login(self, payload: LoginRequest) -> AuthResponse:
        user = self.users.get_by_email(payload.email)
        if user is None or not verify_password(payload.password, user.password_hash):
            raise UnauthorizedError("Invalid email or password.")

        token = create_access_token(user_id=user.id, role=user.role)
        return AuthResponse(access_token=token, user=UserPublic.model_validate(user))
