from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="DeliveryPositionRequest")


@_attrs_define
class DeliveryPositionRequest:
    """配送方单次授权下的校内 25 米网格位置。不得传入经纬度、轨迹或收件信息

    Attributes:
        accuracy (int):
        lease_id (UUID):
        sequence (int):
        x (int):
        z (int):
    """

    accuracy: int
    lease_id: UUID
    sequence: int
    x: int
    z: int
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        accuracy = self.accuracy

        lease_id = str(self.lease_id)

        sequence = self.sequence

        x = self.x

        z = self.z

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "accuracy": accuracy,
                "leaseId": lease_id,
                "sequence": sequence,
                "x": x,
                "z": z,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        accuracy = d.pop("accuracy")

        lease_id = UUID(d.pop("leaseId"))

        sequence = d.pop("sequence")

        x = d.pop("x")

        z = d.pop("z")

        delivery_position_request = cls(
            accuracy=accuracy,
            lease_id=lease_id,
            sequence=sequence,
            x=x,
            z=z,
        )

        delivery_position_request.additional_properties = d
        return delivery_position_request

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
