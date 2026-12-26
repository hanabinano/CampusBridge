from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="DeliveryPositionView")


@_attrs_define
class DeliveryPositionView:
    """仅双方可见的最新位置，网格单位为米。过期立即停止展示

    Attributes:
        accuracy (int | Unset):
        expires_at (datetime.datetime | Unset):
        updated_at (datetime.datetime | Unset):
        x (int | Unset):
        z (int | Unset):
    """

    accuracy: int | Unset = UNSET
    expires_at: datetime.datetime | Unset = UNSET
    updated_at: datetime.datetime | Unset = UNSET
    x: int | Unset = UNSET
    z: int | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        accuracy = self.accuracy

        expires_at: str | Unset = UNSET
        if not isinstance(self.expires_at, Unset):
            expires_at = self.expires_at.isoformat()

        updated_at: str | Unset = UNSET
        if not isinstance(self.updated_at, Unset):
            updated_at = self.updated_at.isoformat()

        x = self.x

        z = self.z

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update({})
        if accuracy is not UNSET:
            field_dict["accuracy"] = accuracy
        if expires_at is not UNSET:
            field_dict["expiresAt"] = expires_at
        if updated_at is not UNSET:
            field_dict["updatedAt"] = updated_at
        if x is not UNSET:
            field_dict["x"] = x
        if z is not UNSET:
            field_dict["z"] = z

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        accuracy = d.pop("accuracy", UNSET)

        _expires_at = d.pop("expiresAt", UNSET)
        expires_at: datetime.datetime | Unset
        if isinstance(_expires_at, Unset):
            expires_at = UNSET
        else:
            expires_at = datetime.datetime.fromisoformat(_expires_at)

        _updated_at = d.pop("updatedAt", UNSET)
        updated_at: datetime.datetime | Unset
        if isinstance(_updated_at, Unset):
            updated_at = UNSET
        else:
            updated_at = datetime.datetime.fromisoformat(_updated_at)

        x = d.pop("x", UNSET)

        z = d.pop("z", UNSET)

        delivery_position_view = cls(
            accuracy=accuracy,
            expires_at=expires_at,
            updated_at=updated_at,
            x=x,
            z=z,
        )

        delivery_position_view.additional_properties = d
        return delivery_position_view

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
