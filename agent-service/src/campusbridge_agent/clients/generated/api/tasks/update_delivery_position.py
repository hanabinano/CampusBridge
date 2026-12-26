from http import HTTPStatus
from typing import Any
from urllib.parse import quote

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.api_response_void import ApiResponseVoid
from ...models.delivery_position_request import DeliveryPositionRequest
from ...models.error_response import ErrorResponse
from ...types import Response


def _get_kwargs(
    task_id: int,
    *,
    body: DeliveryPositionRequest,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "put",
        "url": "/tasks/{task_id}/delivery/position".format(
            task_id=quote(str(task_id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ApiResponseVoid | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = ApiResponseVoid.from_dict(response.json())

        return response_200

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 403:
        response_403 = ErrorResponse.from_dict(response.json())

        return response_403

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 409:
        response_409 = ErrorResponse.from_dict(response.json())

        return response_409

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ApiResponseVoid | ErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    task_id: int,
    *,
    client: AuthenticatedClient,
    body: DeliveryPositionRequest,
) -> Response[ApiResponseVoid | ErrorResponse]:
    """上报本次授权下最新的校内网格位置

    Args:
        task_id (int):
        body (DeliveryPositionRequest): 配送方单次授权下的校内 25 米网格位置。不得传入经纬度、轨迹或收件信息

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ApiResponseVoid | ErrorResponse]
    """

    kwargs = _get_kwargs(
        task_id=task_id,
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    task_id: int,
    *,
    client: AuthenticatedClient,
    body: DeliveryPositionRequest,
) -> ApiResponseVoid | ErrorResponse | None:
    """上报本次授权下最新的校内网格位置

    Args:
        task_id (int):
        body (DeliveryPositionRequest): 配送方单次授权下的校内 25 米网格位置。不得传入经纬度、轨迹或收件信息

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ApiResponseVoid | ErrorResponse
    """

    return sync_detailed(
        task_id=task_id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    task_id: int,
    *,
    client: AuthenticatedClient,
    body: DeliveryPositionRequest,
) -> Response[ApiResponseVoid | ErrorResponse]:
    """上报本次授权下最新的校内网格位置

    Args:
        task_id (int):
        body (DeliveryPositionRequest): 配送方单次授权下的校内 25 米网格位置。不得传入经纬度、轨迹或收件信息

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ApiResponseVoid | ErrorResponse]
    """

    kwargs = _get_kwargs(
        task_id=task_id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    task_id: int,
    *,
    client: AuthenticatedClient,
    body: DeliveryPositionRequest,
) -> ApiResponseVoid | ErrorResponse | None:
    """上报本次授权下最新的校内网格位置

    Args:
        task_id (int):
        body (DeliveryPositionRequest): 配送方单次授权下的校内 25 米网格位置。不得传入经纬度、轨迹或收件信息

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ApiResponseVoid | ErrorResponse
    """

    return (
        await asyncio_detailed(
            task_id=task_id,
            client=client,
            body=body,
        )
    ).parsed
