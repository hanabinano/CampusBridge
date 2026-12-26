from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.delivery_stage_request_stage import DeliveryStageRequestStage

T = TypeVar("T", bound="DeliveryStageRequest")


@_attrs_define
class DeliveryStageRequest:
    """
    Attributes:
        stage (DeliveryStageRequestStage): 接单人主动更新的取送进度，不代表已提交交付凭证或完成验收
        terms_version (int):
    """

    stage: DeliveryStageRequestStage
    terms_version: int
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        stage = self.stage.value

        terms_version = self.terms_version

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "stage": stage,
                "termsVersion": terms_version,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        stage = DeliveryStageRequestStage(d.pop("stage"))

        terms_version = d.pop("termsVersion")

        delivery_stage_request = cls(
            stage=stage,
            terms_version=terms_version,
        )

        delivery_stage_request.additional_properties = d
        return delivery_stage_request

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
