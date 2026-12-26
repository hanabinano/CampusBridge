from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, Self, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="DeliveryLeaseView")


@_attrs_define
class DeliveryLeaseView:
    """本次主动共享的标识与最长授权截止时间。60 秒无新位置自动失效

    Attributes:
        ends_at (datetime.datetime | Unset):
        lease_id (UUID | Unset):
    """

    ends_at: datetime.datetime | Unset = UNSET
    lease_id: UUID | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        ends_at: str | Unset = UNSET
        if not isinstance(self.ends_at, Unset):
            ends_at = self.ends_at.isoformat()

        lease_id: str | Unset = UNSET
        if not isinstance(self.lease_id, Unset):
            lease_id = str(self.lease_id)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update({})
        if ends_at is not UNSET:
            field_dict["endsAt"] = ends_at
        if lease_id is not UNSET:
            field_dict["leaseId"] = lease_id

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        _ends_at = d.pop("endsAt", UNSET)
        ends_at: datetime.datetime | Unset
        if isinstance(_ends_at, Unset):
            ends_at = UNSET
        else:
            ends_at = datetime.datetime.fromisoformat(_ends_at)

        _lease_id = d.pop("leaseId", UNSET)
        lease_id: UUID | Unset
        if isinstance(_lease_id, Unset):
            lease_id = UNSET
        else:
            lease_id = UUID(_lease_id)

        delivery_lease_view = cls(
            ends_at=ends_at,
            lease_id=lease_id,
        )

        delivery_lease_view.additional_properties = d
        return delivery_lease_view

    @property
    def additional_keys(self) -> list[str]:
        return list(self.additional_properties.keys())

    def __getitem__(self, key: str) -> Any:
        return self.additional_properties[key]

    def __setitem__(self, key: str, value: Any) -> None:
        self.additional_properties[key] = value

    def __delitem__(self, key: str) -> None:
        del self.additional_properties[key]

    def __contains__(self, key: str) -> bool:
        return key in self.additional_properties
