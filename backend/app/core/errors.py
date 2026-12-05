from fastapi import Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

REDACTED_PASSWORD_INPUT = "[REDACTED]"


def _is_password_location(loc: list[object]) -> bool:
    return any(
        isinstance(part, str) and "password" in part.lower()
        for part in loc
    )


def validation_exception_handler(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    errors = jsonable_encoder(exc.errors())

    for error in errors:
        if not isinstance(error, dict):
            continue

        if _is_password_location(error.get("loc", [])) and "input" in error:
            error["input"] = REDACTED_PASSWORD_INPUT
            error.pop("ctx", None)

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": errors},
    )