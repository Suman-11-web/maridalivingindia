import logging
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status

logger = logging.getLogger("mrida.api")


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        detail = response.data
        if isinstance(detail, dict) and "detail" in detail:
            message = str(detail["detail"])
            errors = {k: v for k, v in detail.items() if k != "detail"}
        elif isinstance(detail, dict):
            message = "Validation error. Please review the highlighted fields."
            errors = detail
        elif isinstance(detail, list):
            message = str(detail[0]) if detail else "Request error."
            errors = {"non_field_errors": detail}
        else:
            message = str(detail)
            errors = {}
        response.data = {
            "success": False,
            "message": message,
            "errors": errors,
        }
        return response

    logger.exception("Unhandled API exception", exc_info=exc)
    return Response(
        {
            "success": False,
            "message": "An unexpected server error occurred. Please try again shortly.",
            "errors": {},
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
